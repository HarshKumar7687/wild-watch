import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Camera from '../models/Camera.js';
import FeedingLog from '../models/FeedingLog.js';
import AidAlert from '../models/AidAlert.js';
import { estimateEtaMinutes, getDateKey, haversineMeters } from '../utils/geo.js';

function offsetDateKey(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getDateKey(d);
}

async function seed() {
  await connectDB();

  console.log('[Seed] Ensuring geospatial & unique indexes...');
  await Promise.all([
    User.syncIndexes(),
    Camera.syncIndexes(),
    FeedingLog.syncIndexes(),
    AidAlert.syncIndexes(),
  ]);

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const teamHash = await bcrypt.hash('Team@123', 10);

  const usersData = [
    {
      name: 'Dr. Arjun Mehta (Director)',
      email: 'admin@wildwatch.local',
      passwordHash: adminHash,
      role: 'admin',
      teamCode: null,
      sector: 'Sanctuary Command HQ',
      phone: '+91-98000-00100',
      availability: 'available',
      location: { type: 'Point', coordinates: [86.2000, 22.9000] },
    },
    {
      name: 'Aid Team Alpha',
      email: 'alpha@wildwatch.local',
      passwordHash: teamHash,
      role: 'aid_team',
      teamCode: 'ALPHA',
      sector: 'North Sector Outpost',
      phone: '+91-98000-00101',
      availability: 'available',
      location: { type: 'Point', coordinates: [86.1975, 22.9115] },
    },
    {
      name: 'Aid Team Bravo',
      email: 'bravo@wildwatch.local',
      passwordHash: teamHash,
      role: 'aid_team',
      teamCode: 'BRAVO',
      sector: 'East Sector Station',
      phone: '+91-98000-00102',
      availability: 'available',
      location: { type: 'Point', coordinates: [86.2160, 22.9015] },
    },
    {
      name: 'Aid Team Charlie',
      email: 'charlie@wildwatch.local',
      passwordHash: teamHash,
      role: 'aid_team',
      teamCode: 'CHARLIE',
      sector: 'South Sector Base',
      phone: '+91-98000-00103',
      availability: 'available',
      location: { type: 'Point', coordinates: [86.1995, 22.8878] },
    },
  ];

  const userMap = new Map();
  for (const data of usersData) {
    const doc = await User.findOneAndUpdate(
      { email: data.email },
      { $setOnInsert: data },
      { upsert: true, new: true }
    );
    // Keep password hashes & roles guaranteed valid on re-seed, preserve moved pins/availability unless missing
    if (!doc.location?.coordinates?.length) {
      doc.location = data.location;
      await doc.save();
    }
    userMap.set(data.email, doc);
  }
  console.log(`[Seed] Users ready: ${userMap.size}`);

  const camerasData = [
    {
      cameraCode: 'CAM-01',
      name: 'Tiger Ridge Cam',
      enclosureName: 'Tiger Ridge',
      zone: 'North-West Sector',
      type: 'fixed',
      species: 'Royal Bengal Tiger',
      animalCount: 2,
      feedMode: 'procedural',
      scenePreset: 'tiger',
      lightingMode: 'night',
      location: { type: 'Point', coordinates: [86.1932, 22.9084] },
      enclosurePolygon: [
        [86.1905, 22.9102],
        [86.1958, 22.9106],
        [86.1962, 22.9062],
        [86.1902, 22.9065],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'CAM-02',
      name: 'Elephant Meadow Cam',
      enclosureName: 'Elephant Meadow',
      zone: 'East Sector',
      type: 'fixed',
      species: 'Asian Elephant',
      animalCount: 4,
      feedMode: 'procedural',
      scenePreset: 'elephant',
      lightingMode: 'day',
      location: { type: 'Point', coordinates: [86.2118, 22.9042] },
      enclosurePolygon: [
        [86.2082, 22.9068],
        [86.2156, 22.9064],
        [86.2158, 22.9012],
        [86.2085, 22.9018],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'CAM-03',
      name: 'Rhino Flats Cam',
      enclosureName: 'Rhino Flats',
      zone: 'North-East Sector',
      type: 'fixed',
      species: 'One-Horned Rhino',
      animalCount: 2,
      feedMode: 'procedural',
      scenePreset: 'rhino',
      lightingMode: 'night',
      location: { type: 'Point', coordinates: [86.2058, 22.9096] },
      enclosurePolygon: [
        [86.2026, 22.9120],
        [86.2090, 22.9116],
        [86.2086, 22.9074],
        [86.2024, 22.9078],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'CAM-04',
      name: 'Wolf Hollow Cam',
      enclosureName: 'Wolf Hollow',
      zone: 'South-West Sector',
      type: 'fixed',
      species: 'Indian Grey Wolf',
      animalCount: 5,
      feedMode: 'procedural',
      scenePreset: 'wolf',
      lightingMode: 'night',
      location: { type: 'Point', coordinates: [86.1918, 22.8938] },
      enclosurePolygon: [
        [86.1886, 22.8962],
        [86.1950, 22.8960],
        [86.1948, 22.8914],
        [86.1888, 22.8916],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'CAM-05',
      name: 'Aviary Dome Cam',
      enclosureName: 'Aviary Dome',
      zone: 'Central Sector',
      type: 'fixed',
      species: 'Peafowl & Hornbills',
      animalCount: 12,
      feedMode: 'procedural',
      scenePreset: 'aviary',
      lightingMode: 'day',
      location: { type: 'Point', coordinates: [86.2016, 22.9006] },
      enclosurePolygon: [
        [86.1992, 22.9025],
        [86.2042, 22.9024],
        [86.2044, 22.8986],
        [86.1990, 22.8988],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'CAM-06',
      name: 'Marsh Reserve Cam',
      enclosureName: 'Marsh Reserve',
      zone: 'South-East Sector',
      type: 'fixed',
      species: 'Marsh Crocodile',
      animalCount: 3,
      feedMode: 'procedural',
      scenePreset: 'marsh',
      lightingMode: 'day',
      location: { type: 'Point', coordinates: [86.2088, 22.8924] },
      enclosurePolygon: [
        [86.2054, 22.8950],
        [86.2124, 22.8946],
        [86.2126, 22.8898],
        [86.2052, 22.8902],
      ],
      status: 'online',
      droneTelemetry: null,
    },
    {
      cameraCode: 'DRN-01',
      name: 'Drone Hawk-1',
      enclosureName: 'North Perimeter Patrol',
      zone: 'North Corridor',
      type: 'drone',
      species: 'Perimeter Sweep (Multi)',
      animalCount: 4,
      feedMode: 'procedural',
      scenePreset: 'elephant',
      lightingMode: 'day',
      location: { type: 'Point', coordinates: [86.1998, 22.9126] },
      enclosurePolygon: [],
      status: 'online',
      droneTelemetry: {
        battery: 82,
        altitudeM: 45,
        speedKmh: 26,
        headingDeg: 112,
        patrolPath: [
          [86.1900, 22.9122],
          [86.1972, 22.9144],
          [86.2064, 22.9136],
          [86.2116, 22.9098],
          [86.2040, 22.9082],
          [86.1942, 22.9094],
        ],
      },
    },
    {
      cameraCode: 'DRN-02',
      name: 'Drone Owl-2',
      enclosureName: 'South Valley Night Patrol',
      zone: 'South Corridor',
      type: 'drone',
      species: 'Night Watch (Multi)',
      animalCount: 3,
      feedMode: 'procedural',
      scenePreset: 'tiger',
      lightingMode: 'night',
      location: { type: 'Point', coordinates: [86.2014, 22.8892] },
      enclosurePolygon: [],
      status: 'online',
      droneTelemetry: {
        battery: 67,
        altitudeM: 38,
        speedKmh: 22,
        headingDeg: 248,
        patrolPath: [
          [86.1892, 22.8902],
          [86.1968, 22.8868],
          [86.2058, 22.8864],
          [86.2128, 22.8896],
          [86.2068, 22.8938],
          [86.1946, 22.8926],
        ],
      },
    },
  ];

  const camMap = new Map();
  for (const data of camerasData) {
    const doc = await Camera.findOneAndUpdate(
      { cameraCode: data.cameraCode },
      { $setOnInsert: data },
      { upsert: true, new: true }
    );
    camMap.set(data.cameraCode, doc);
  }
  console.log(`[Seed] Cameras & drones ready: ${camMap.size}`);

  const admin = userMap.get('admin@wildwatch.local');
  const todayKey = getDateKey();
  const yesterdayKey = offsetDateKey(1);
  const twoDaysAgoKey = offsetDateKey(2);

  // Mixed today feeding (4 fed, 4 pending)
  const fedTodayConfig = {
    'CAM-01': { isFed: false, quantity: '', notes: 'Scheduled dusk meat ration pending.' },
    'CAM-02': { isFed: true, quantity: '65 kg fodder & bananas', notes: 'Herd ate normally; watering trough refilled.' },
    'CAM-03': { isFed: false, quantity: '', notes: 'Evening grass bundles awaiting check.' },
    'CAM-04': { isFed: false, quantity: '', notes: 'Pack feeding scheduled at 19:00.' },
    'CAM-05': { isFed: true, quantity: '4.5 kg mixed seed & fruit', notes: 'All hornbills active at canopy trays.' },
    'CAM-06': { isFed: true, quantity: '9 kg fresh fish', notes: '3 crocodiles fed cleanly along bank.' },
    'DRN-01': { isFed: true, quantity: 'Aerial visual sweep', notes: 'North corridor feeders verified full.' },
    'DRN-02': { isFed: false, quantity: '', notes: 'South valley feeding stations pending night pass.' },
  };

  for (const [code, cfg] of Object.entries(fedTodayConfig)) {
    const cam = camMap.get(code);
    if (!cam) continue;
    await FeedingLog.findOneAndUpdate(
      { cameraId: cam._id, dateKey: todayKey },
      {
        $setOnInsert: {
          cameraId: cam._id,
          enclosureName: cam.enclosureName,
          dateKey: todayKey,
          isFed: cfg.isFed,
          fedAt: cfg.isFed ? new Date(Date.now() - 1000 * 60 * 95) : null,
          markedBy: cfg.isFed ? admin._id : null,
          quantity: cfg.quantity,
          notes: cfg.notes,
        },
      },
      { upsert: true, new: true }
    );
  }

  // Two past days of historical feeding logs
  const pastDays = [
    { key: yesterdayKey, unfedCodes: ['CAM-04'] },
    { key: twoDaysAgoKey, unfedCodes: [] },
  ];

  for (const day of pastDays) {
    for (const [code, cam] of camMap.entries()) {
      const isFed = !day.unfedCodes.includes(code);
      await FeedingLog.findOneAndUpdate(
        { cameraId: cam._id, dateKey: day.key },
        {
          $setOnInsert: {
            cameraId: cam._id,
            enclosureName: cam.enclosureName,
            dateKey: day.key,
            isFed,
            fedAt: isFed ? new Date(`${day.key}T08:45:00.000Z`) : null,
            markedBy: isFed ? admin._id : null,
            quantity: isFed ? 'Standard daily ration' : '',
            notes: isFed
              ? 'Routine check complete — normal appetite observed.'
              : 'Delayed due to evening storm inspection.',
          },
        },
        { upsert: true, new: true }
      );
    }
  }
  console.log('[Seed] Feeding logs ready (today mixed + 2 historical days).');

  // One resolved historical Aid Alert
  const elephantCam = camMap.get('CAM-02');
  const bravoTeam = userMap.get('bravo@wildwatch.local');
  const charlieTeam = userMap.get('charlie@wildwatch.local');
  const dist = haversineMeters(bravoTeam.location.coordinates, elephantCam.location.coordinates);
  const eta = estimateEtaMinutes(dist);
  const createdAt = new Date(Date.now() - 1000 * 60 * 60 * 18);

  await AidAlert.findOneAndUpdate(
    { alertCode: 'AID-1001' },
    {
      $setOnInsert: {
        alertCode: 'AID-1001',
        cameraId: elephantCam._id,
        cameraCode: elephantCam.cameraCode,
        enclosureName: elephantCam.enclosureName,
        species: elephantCam.species,
        location: elephantCam.location,
        reportedBy: admin._id,
        assignedTeamId: bravoTeam._id,
        backupTeamIds: [charlieTeam._id],
        excludedTeamIds: [],
        distanceMeters: dist,
        etaMinutes: eta,
        reason: 'Injury / limping',
        severity: 'urgent',
        message: 'Juvenile Asian Elephant observed favoring front left foot near watering pond.',
        snapshotDataUrl: null,
        isThermalCapture: false,
        status: 'resolved',
        examOutcome: 'Under Observation',
        examNotes: 'Minor thorn lodged in left pad; cleaned and treated with antiseptic spray.',
        medicationAction: 'Topical antiseptic + 48h remote thermal check',
        resolvedAt: new Date(createdAt.getTime() + 1000 * 60 * 42),
        createdAt,
        timeline: [
          {
            status: 'dispatched',
            note: `Dispatched nearest available team: ${bravoTeam.name} (${dist} m, ETA ~${eta} min).`,
            actorId: admin._id,
            actorName: admin.name,
            timestamp: createdAt,
          },
          {
            status: 'en_route',
            note: `${bravoTeam.name} acknowledged and departed East Sector Station.`,
            actorId: bravoTeam._id,
            actorName: bravoTeam.name,
            timestamp: new Date(createdAt.getTime() + 1000 * 60 * 3),
          },
          {
            status: 'examining',
            note: 'On site at Elephant Meadow — conducting hoof and pad inspection.',
            actorId: bravoTeam._id,
            actorName: bravoTeam.name,
            timestamp: new Date(createdAt.getTime() + 1000 * 60 * 11),
          },
          {
            status: 'resolved',
            note: 'Minor thorn removed and pad cleaned. Gait normalized; flagged for observation.',
            actorId: bravoTeam._id,
            actorName: bravoTeam.name,
            timestamp: new Date(createdAt.getTime() + 1000 * 60 * 42),
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  console.log('[Seed] Historical Aid Alert AID-1001 ready.');
  console.log('[Seed] Completed idempotent seed successfully.');
}

seed()
  .catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

import express from 'express';
import mongoose from 'mongoose';
import Camera from '../models/Camera.js';
import FeedingLog from '../models/FeedingLog.js';
import { protect, authorize } from '../middleware/auth.js';
import { getDateKey, isValidCoordinates } from '../utils/geo.js';
import { emitEvent } from '../sockets/socketHandler.js';

const router = express.Router();

router.use(protect);

// GET /api/cameras
router.get('/', async (req, res, next) => {
  try {
    const todayKey = getDateKey();
    const [cameras, todayLogs] = await Promise.all([
      Camera.find().sort({ type: 1, cameraCode: 1 }).lean(),
      FeedingLog.find({ dateKey: todayKey })
        .populate('markedBy', 'name email role')
        .lean(),
    ]);

    const logByCam = new Map(todayLogs.map((log) => [log.cameraId.toString(), log]));
    const enriched = cameras.map((cam) => ({
      ...cam,
      todayFeeding: logByCam.get(cam._id.toString()) || {
        cameraId: cam._id,
        enclosureName: cam.enclosureName,
        dateKey: todayKey,
        isFed: false,
        fedAt: null,
        markedBy: null,
        quantity: '',
        notes: '',
      },
    }));

    return res.json({ cameras: enriched, dateKey: todayKey });
  } catch (err) {
    return next(err);
  }
});

// GET /api/cameras/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid camera ID.' });
    }
    const camera = await Camera.findById(req.params.id).lean();
    if (!camera) {
      return res.status(404).json({ message: 'Camera not found.' });
    }
    const todayKey = getDateKey();
    const log = await FeedingLog.findOne({ cameraId: camera._id, dateKey: todayKey })
      .populate('markedBy', 'name email role')
      .lean();

    return res.json({
      camera: {
        ...camera,
        todayFeeding: log || {
          cameraId: camera._id,
          enclosureName: camera.enclosureName,
          dateKey: todayKey,
          isFed: false,
          fedAt: null,
          markedBy: null,
          quantity: '',
          notes: '',
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/cameras (admin)
router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const {
      cameraCode,
      name,
      enclosureName,
      zone,
      type = 'fixed',
      species,
      animalCount = 1,
      feedMode = 'procedural',
      videoUrl = null,
      scenePreset = 'tiger',
      lightingMode = 'day',
      coordinates,
      enclosurePolygon = [],
      status = 'online',
      droneTelemetry = null,
    } = req.body;

    if (!cameraCode || !name || !enclosureName || !zone || !species) {
      return res.status(400).json({
        message: 'cameraCode, name, enclosureName, zone, and species are required.',
      });
    }

    const lng = Number(coordinates?.[0]);
    const lat = Number(coordinates?.[1]);
    if (!isValidCoordinates(lng, lat)) {
      return res.status(400).json({ message: 'Valid [lng, lat] coordinates are required.' });
    }

    const created = await Camera.create({
      cameraCode: String(cameraCode).trim().toUpperCase(),
      name: String(name).trim(),
      enclosureName: String(enclosureName).trim(),
      zone: String(zone).trim(),
      type,
      species: String(species).trim(),
      animalCount: Number(animalCount) || 0,
      feedMode,
      videoUrl: videoUrl ? String(videoUrl).trim() : null,
      scenePreset,
      lightingMode,
      location: { type: 'Point', coordinates: [lng, lat] },
      enclosurePolygon: Array.isArray(enclosurePolygon) ? enclosurePolygon : [],
      status,
      droneTelemetry: type === 'drone' ? droneTelemetry || { battery: 95, altitudeM: 42, speedKmh: 20, headingDeg: 90, patrolPath: [] } : null,
    });

    const payload = {
      ...created.toObject(),
      todayFeeding: {
        cameraId: created._id,
        enclosureName: created.enclosureName,
        dateKey: getDateKey(),
        isFed: false,
        fedAt: null,
        markedBy: null,
        quantity: '',
        notes: '',
      },
    };

    emitEvent(req, 'camera:updated', { action: 'created', camera: payload });
    return res.status(201).json({ camera: payload });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/cameras/:id (admin)
router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid camera ID.' });
    }
    const camera = await Camera.findById(req.params.id);
    if (!camera) {
      return res.status(404).json({ message: 'Camera not found.' });
    }

    const editable = [
      'name',
      'enclosureName',
      'zone',
      'type',
      'species',
      'animalCount',
      'feedMode',
      'videoUrl',
      'scenePreset',
      'lightingMode',
      'enclosurePolygon',
      'status',
      'droneTelemetry',
    ];

    for (const key of editable) {
      if (req.body[key] !== undefined) {
        camera[key] = req.body[key];
      }
    }

    if (req.body.cameraCode !== undefined) {
      camera.cameraCode = String(req.body.cameraCode).trim().toUpperCase();
    }

    if (Array.isArray(req.body.coordinates) && req.body.coordinates.length === 2) {
      const lng = Number(req.body.coordinates[0]);
      const lat = Number(req.body.coordinates[1]);
      if (!isValidCoordinates(lng, lat)) {
        return res.status(400).json({ message: 'Invalid [lng, lat] coordinates.' });
      }
      camera.location = { type: 'Point', coordinates: [lng, lat] };
    }

    await camera.save();

    const todayKey = getDateKey();
    const log = await FeedingLog.findOne({ cameraId: camera._id, dateKey: todayKey })
      .populate('markedBy', 'name email role')
      .lean();

    const payload = {
      ...camera.toObject(),
      todayFeeding: log || {
        cameraId: camera._id,
        enclosureName: camera.enclosureName,
        dateKey: todayKey,
        isFed: false,
        fedAt: null,
        markedBy: null,
        quantity: '',
        notes: '',
      },
    };

    emitEvent(req, 'camera:updated', { action: 'updated', camera: payload });
    return res.json({ camera: payload });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/cameras/:id/lighting
router.patch('/:id/lighting', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid camera ID.' });
    }
    const camera = await Camera.findById(req.params.id);
    if (!camera) {
      return res.status(404).json({ message: 'Camera not found.' });
    }

    const requested = req.body.lightingMode;
    if (requested && !['day', 'night'].includes(requested)) {
      return res.status(400).json({ message: 'lightingMode must be day or night.' });
    }

    camera.lightingMode = requested || (camera.lightingMode === 'night' ? 'day' : 'night');
    await camera.save();

    emitEvent(req, 'camera:updated', {
      action: 'lighting',
      cameraId: camera._id.toString(),
      lightingMode: camera.lightingMode,
      camera: camera.toObject(),
    });

    return res.json({ camera });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/cameras/:id (admin)
router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid camera ID.' });
    }
    const deleted = await Camera.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Camera not found.' });
    }

    emitEvent(req, 'camera:updated', {
      action: 'deleted',
      cameraId: deleted._id.toString(),
    });

    return res.json({ message: 'Camera deleted.', cameraId: deleted._id });
  } catch (err) {
    return next(err);
  }
});

export default router;

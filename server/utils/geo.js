const EARTH_RADIUS_M = 6371000;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in meters between [lng1, lat1] and [lng2, lat2].
 */
export function haversineMeters(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) return Infinity;
  const [lng1, lat1] = coordsA;
  const [lng2, lat2] = coordsB;

  if (
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng2) ||
    !Number.isFinite(lat2)
  ) {
    return Infinity;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_M * c);
}

/**
 * Estimates response ETA in minutes assuming off-road sanctuary patrol vehicle
 * speed (~24 km/h = 400 m/min) with 1 minute dispatch mobilization overhead.
 */
export function estimateEtaMinutes(distanceMeters, speedKmh = 24) {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return 0;
  const metersPerMin = (speedKmh * 1000) / 60;
  const travel = distanceMeters / metersPerMin;
  return Math.max(1, Math.ceil(travel + 1));
}

export function isValidCoordinates(lng, lat) {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

/**
 * Returns local calendar date key formatted as YYYY-MM-DD.
 */
export function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Ranks candidate aid teams by distance from [lng, lat].
 * Attempts MongoDB $near geospatial query first, falling back to in-memory
 * Haversine sort if an index is unavailable or empty.
 */
export async function rankNearestTeams(UserModel, { lng, lat, excludeIds = [], availableOnly = true }) {
  const excludeObjectIds = excludeIds.filter(Boolean);
  const baseQuery = {
    role: 'aid_team',
    ...(excludeObjectIds.length > 0 ? { _id: { $nin: excludeObjectIds } } : {}),
    ...(availableOnly ? { availability: 'available' } : {}),
  };

  let teams = [];
  try {
    teams = await UserModel.find({
      ...baseQuery,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
        },
      },
    })
      .select('-passwordHash')
      .lean();
  } catch {
    teams = await UserModel.find(baseQuery).select('-passwordHash').lean();
  }

  return teams
    .map((team) => {
      const teamCoords = team.location?.coordinates || [lng, lat];
      const distanceMeters = haversineMeters(teamCoords, [lng, lat]);
      const etaMinutes = estimateEtaMinutes(distanceMeters);
      return {
        ...team,
        distanceMeters,
        etaMinutes,
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

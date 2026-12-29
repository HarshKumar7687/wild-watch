import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { protect, authorize } from '../middleware/auth.js';
import { isValidCoordinates, rankNearestTeams } from '../utils/geo.js';
import { emitEvent } from '../sockets/socketHandler.js';

const router = express.Router();

router.use(protect);

// GET /api/teams
router.get('/', async (_req, res, next) => {
  try {
    const teams = await User.find({ role: 'aid_team' })
      .select('-passwordHash')
      .populate('activeAlertId', 'alertCode enclosureName status severity')
      .sort({ teamCode: 1, name: 1 })
      .lean();

    return res.json({ teams });
  } catch (err) {
    return next(err);
  }
});

// GET /api/teams/nearest?lng=&lat=&excludeIds=
router.get('/nearest', async (req, res, next) => {
  try {
    const lng = Number(req.query.lng);
    const lat = Number(req.query.lat);
    if (!isValidCoordinates(lng, lat)) {
      return res.status(400).json({ message: 'Valid lng and lat query params are required.' });
    }

    const excludeIds = req.query.excludeIds
      ? String(req.query.excludeIds)
          .split(',')
          .map((id) => id.trim())
          .filter((id) => mongoose.isValidObjectId(id))
          .map((id) => new mongoose.Types.ObjectId(id))
      : [];

    const [availableTeams, allTeams] = await Promise.all([
      rankNearestTeams(User, { lng, lat, excludeIds, availableOnly: true }),
      rankNearestTeams(User, { lng, lat, excludeIds: [], availableOnly: false }),
    ]);

    const nearest = availableTeams[0] || null;
    const backupTeams = availableTeams.slice(1);
    const unavailableTeams = allTeams.filter(
      (t) =>
        t.availability !== 'available' ||
        excludeIds.some((ex) => ex.toString() === t._id.toString())
    );

    return res.json({
      target: { lng, lat },
      nearest,
      backupTeams,
      unavailableTeams,
      totalAvailable: availableTeams.length,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/teams/me/location
router.patch('/me/location', async (req, res, next) => {
  try {
    const lng = Number(req.body.lng ?? req.body.coordinates?.[0]);
    const lat = Number(req.body.lat ?? req.body.coordinates?.[1]);
    if (!isValidCoordinates(lng, lat)) {
      return res.status(400).json({ message: 'Valid [lng, lat] coordinates are required.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          location: { type: 'Point', coordinates: [lng, lat] },
          lastLocationUpdate: new Date(),
        },
      },
      { new: true }
    ).select('-passwordHash');

    emitEvent(req, 'team:locationUpdated', {
      teamId: user._id.toString(),
      teamCode: user.teamCode,
      name: user.name,
      location: user.location,
      lastLocationUpdate: user.lastLocationUpdate,
      team: user,
    });

    return res.json({ team: user });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/teams/:id/location (admin demo override to drag any team pin)
router.patch('/:id/location', authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID.' });
    }
    const lng = Number(req.body.lng ?? req.body.coordinates?.[0]);
    const lat = Number(req.body.lat ?? req.body.coordinates?.[1]);
    if (!isValidCoordinates(lng, lat)) {
      return res.status(400).json({ message: 'Valid [lng, lat] coordinates are required.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          location: { type: 'Point', coordinates: [lng, lat] },
          lastLocationUpdate: new Date(),
        },
      },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    emitEvent(req, 'team:locationUpdated', {
      teamId: user._id.toString(),
      teamCode: user.teamCode,
      name: user.name,
      location: user.location,
      lastLocationUpdate: user.lastLocationUpdate,
      team: user,
    });

    return res.json({ team: user });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/teams/me/availability
router.patch('/me/availability', async (req, res, next) => {
  try {
    const availability = String(req.body.availability || '');
    if (!['available', 'busy', 'offline'].includes(availability)) {
      return res.status(400).json({
        message: 'availability must be available, busy, or offline.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { availability } },
      { new: true }
    ).select('-passwordHash');

    emitEvent(req, 'team:availabilityUpdated', {
      teamId: user._id.toString(),
      availability: user.availability,
      team: user,
    });

    return res.json({ team: user });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/teams/:id/availability (admin override)
router.patch('/:id/availability', authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID.' });
    }
    const availability = String(req.body.availability || '');
    if (!['available', 'busy', 'offline'].includes(availability)) {
      return res.status(400).json({
        message: 'availability must be available, busy, or offline.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { availability } },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    emitEvent(req, 'team:availabilityUpdated', {
      teamId: user._id.toString(),
      availability: user.availability,
      team: user,
    });

    return res.json({ team: user });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/teams/:id (admin update details)
router.patch('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID.' });
    }
    const updates = {};
    for (const field of ['name', 'sector', 'phone', 'teamCode', 'availability']) {
      if (req.body[field] !== undefined) {
        updates[field] =
          field === 'teamCode' ? String(req.body[field]).trim().toUpperCase() : String(req.body[field]).trim();
      }
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ message: 'Team member not found.' });
    }

    emitEvent(req, 'team:availabilityUpdated', { teamId: user._id.toString(), team: user });
    return res.json({ team: user });
  } catch (err) {
    return next(err);
  }
});

export default router;

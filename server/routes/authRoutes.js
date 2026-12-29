import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, authorize, signToken } from '../middleware/auth.js';
import { isValidCoordinates } from '../utils/geo.js';
import { emitEvent } from '../sockets/socketHandler.js';

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/register (Admin only — create aid team members or admins)
router.post('/register', protect, authorize('admin'), async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role = 'aid_team',
      teamCode,
      sector,
      phone,
      availability = 'available',
      coordinates,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    if (!['admin', 'aid_team'].includes(role)) {
      return res.status(400).json({ message: 'Role must be admin or aid_team.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const defaultLng = Number(process.env.SANCTUARY_CENTER_LNG) || 86.2;
    const defaultLat = Number(process.env.SANCTUARY_CENTER_LAT) || 22.9;
    let coords = [defaultLng, defaultLat];

    if (Array.isArray(coordinates) && coordinates.length === 2) {
      const lng = Number(coordinates[0]);
      const lat = Number(coordinates[1]);
      if (!isValidCoordinates(lng, lat)) {
        return res.status(400).json({ message: 'Invalid GPS coordinates.' });
      }
      coords = [lng, lat];
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      teamCode: role === 'aid_team' ? String(teamCode || name.slice(0, 6)).toUpperCase() : null,
      sector: sector ? String(sector).trim() : role === 'admin' ? 'Command HQ' : 'Perimeter Sector',
      phone: phone ? String(phone).trim() : '',
      availability: ['available', 'busy', 'offline'].includes(availability)
        ? availability
        : 'available',
      location: { type: 'Point', coordinates: coords },
      lastLocationUpdate: new Date(),
    });

    const safeUser = created.toSafeObject();
    if (safeUser.role === 'aid_team') {
      emitEvent(req, 'team:availabilityUpdated', { team: safeUser });
    }

    return res.status(201).json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

export default router;

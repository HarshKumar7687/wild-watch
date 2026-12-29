import express from 'express';
import mongoose from 'mongoose';
import Camera from '../models/Camera.js';
import FeedingLog from '../models/FeedingLog.js';
import { protect, authorize } from '../middleware/auth.js';
import { getDateKey, isValidDateKey } from '../utils/geo.js';
import { buildCsv } from '../utils/csv.js';
import { emitEvent } from '../sockets/socketHandler.js';

const router = express.Router();

router.use(protect);

// GET /api/feeding?date=YYYY-MM-DD
router.get('/', async (req, res, next) => {
  try {
    const requestedDate = req.query.date ? String(req.query.date) : getDateKey();
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getDateKey();

    const [cameras, logs] = await Promise.all([
      Camera.find().sort({ type: 1, cameraCode: 1 }).lean(),
      FeedingLog.find({ dateKey })
        .populate('markedBy', 'name email role')
        .lean(),
    ]);

    const logMap = new Map(logs.map((l) => [l.cameraId.toString(), l]));

    const records = cameras.map((cam) => {
      const existing = logMap.get(cam._id.toString());
      return {
        cameraId: cam._id,
        cameraCode: cam.cameraCode,
        cameraName: cam.name,
        enclosureName: cam.enclosureName,
        zone: cam.zone,
        species: cam.species,
        type: cam.type,
        dateKey,
        isFed: Boolean(existing?.isFed),
        fedAt: existing?.fedAt || null,
        markedBy: existing?.markedBy || null,
        quantity: existing?.quantity || '',
        notes: existing?.notes || '',
        updatedAt: existing?.updatedAt || null,
      };
    });

    const fedCount = records.filter((r) => r.isFed).length;
    const totalCount = records.length;

    return res.json({
      dateKey,
      summary: {
        total: totalCount,
        fed: fedCount,
        pending: totalCount - fedCount,
        completionPct: totalCount > 0 ? Math.round((fedCount / totalCount) * 100) : 0,
      },
      records,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/feeding/history
router.get('/history', async (req, res, next) => {
  try {
    const { from, to, cameraId, status } = req.query;
    const filter = {};

    if (from || to) {
      filter.dateKey = {};
      if (from && isValidDateKey(String(from))) filter.dateKey.$gte = String(from);
      if (to && isValidDateKey(String(to))) filter.dateKey.$lte = String(to);
      if (Object.keys(filter.dateKey).length === 0) delete filter.dateKey;
    }

    if (cameraId && mongoose.isValidObjectId(String(cameraId))) {
      filter.cameraId = new mongoose.Types.ObjectId(String(cameraId));
    }

    if (status === 'fed') filter.isFed = true;
    if (status === 'unfed') filter.isFed = false;

    const [logs, totalCameras] = await Promise.all([
      FeedingLog.find(filter)
        .populate('cameraId', 'cameraCode name enclosureName species zone type')
        .populate('markedBy', 'name email role')
        .sort({ dateKey: -1, updatedAt: -1 })
        .limit(500)
        .lean(),
      Camera.countDocuments(),
    ]);

    // Build daily aggregates & streak
    const byDate = new Map();
    for (const log of logs) {
      const current = byDate.get(log.dateKey) || { dateKey: log.dateKey, fed: 0, logged: 0 };
      current.logged += 1;
      if (log.isFed) current.fed += 1;
      byDate.set(log.dateKey, current);
    }

    const dailySummaries = Array.from(byDate.values())
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .map((item) => ({
        ...item,
        totalCameras,
        unfed: Math.max(0, totalCameras - item.fed),
        completionPct: totalCameras > 0 ? Math.round((item.fed / totalCameras) * 100) : 0,
      }));

    let streakDays = 0;
    for (const day of dailySummaries) {
      if (day.fed > 0 && day.fed >= Math.ceil(totalCameras * 0.5)) {
        streakDays += 1;
      } else {
        break;
      }
    }

    return res.json({
      logs,
      dailySummaries,
      streakDays,
      totalCameras,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/feeding/export (admin CSV download)
router.get('/export', authorize('admin'), async (req, res, next) => {
  try {
    const { from, to, cameraId, status } = req.query;
    const filter = {};

    if (from || to) {
      filter.dateKey = {};
      if (from && isValidDateKey(String(from))) filter.dateKey.$gte = String(from);
      if (to && isValidDateKey(String(to))) filter.dateKey.$lte = String(to);
      if (Object.keys(filter.dateKey).length === 0) delete filter.dateKey;
    }

    if (cameraId && mongoose.isValidObjectId(String(cameraId))) {
      filter.cameraId = new mongoose.Types.ObjectId(String(cameraId));
    }

    if (status === 'fed') filter.isFed = true;
    if (status === 'unfed') filter.isFed = false;

    const logs = await FeedingLog.find(filter)
      .populate('cameraId', 'cameraCode name species zone')
      .populate('markedBy', 'name email')
      .sort({ dateKey: -1, enclosureName: 1 })
      .lean();

    const headers = [
      'Date',
      'Camera Code',
      'Enclosure',
      'Zone',
      'Species',
      'Status',
      'Fed At (ISO)',
      'Quantity',
      'Marked By',
      'Notes',
    ];

    const rows = logs.map((log) => [
      log.dateKey,
      log.cameraId?.cameraCode || '',
      log.enclosureName,
      log.cameraId?.zone || '',
      log.cameraId?.species || '',
      log.isFed ? 'Fed' : 'Not Fed',
      log.fedAt ? new Date(log.fedAt).toISOString() : '',
      log.quantity || '',
      log.markedBy?.name || '',
      log.notes || '',
    ]);

    const csv = buildCsv(headers, rows);
    const filename = `wildwatch-feeding-logs-${getDateKey()}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/feeding/:cameraId (admin — upsert daily feeding log)
router.put('/:cameraId', authorize('admin'), async (req, res, next) => {
  try {
    const { cameraId } = req.params;
    if (!mongoose.isValidObjectId(cameraId)) {
      return res.status(400).json({ message: 'Invalid camera ID.' });
    }

    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({ message: 'Camera/enclosure not found.' });
    }

    const requestedDate = req.body.dateKey ? String(req.body.dateKey) : getDateKey();
    const dateKey = isValidDateKey(requestedDate) ? requestedDate : getDateKey();

    const isFed = Boolean(req.body.isFed);
    const quantity = req.body.quantity !== undefined ? String(req.body.quantity).trim() : undefined;
    const notes = req.body.notes !== undefined ? String(req.body.notes).trim() : undefined;

    const existing = await FeedingLog.findOne({ cameraId: camera._id, dateKey });

    const updateDoc = {
      enclosureName: camera.enclosureName,
      isFed,
      fedAt: isFed ? (existing?.isFed && existing?.fedAt ? existing.fedAt : new Date()) : null,
      markedBy: req.user._id,
      ...(quantity !== undefined ? { quantity } : {}),
      ...(notes !== undefined ? { notes } : {}),
    };

    const log = await FeedingLog.findOneAndUpdate(
      { cameraId: camera._id, dateKey },
      { $set: updateDoc },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate('markedBy', 'name email role');

    const payload = {
      cameraId: camera._id.toString(),
      cameraCode: camera.cameraCode,
      enclosureName: camera.enclosureName,
      dateKey,
      isFed: log.isFed,
      fedAt: log.fedAt,
      markedBy: log.markedBy,
      quantity: log.quantity,
      notes: log.notes,
      updatedAt: log.updatedAt,
    };

    emitEvent(req, 'feeding:updated', payload);
    return res.json({ feeding: payload });
  } catch (err) {
    return next(err);
  }
});

export default router;

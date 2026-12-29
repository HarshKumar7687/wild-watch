import express from 'express';
import mongoose from 'mongoose';
import AidAlert from '../models/AidAlert.js';
import Camera from '../models/Camera.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { estimateEtaMinutes, haversineMeters, rankNearestTeams } from '../utils/geo.js';
import { emitEvent } from '../sockets/socketHandler.js';

const router = express.Router();

router.use(protect);

const POPULATE_FIELDS = [
  { path: 'cameraId', select: 'cameraCode name enclosureName zone species type lightingMode scenePreset location status' },
  { path: 'reportedBy', select: 'name email role teamCode' },
  { path: 'assignedTeamId', select: 'name email role teamCode sector phone availability location activeAlertId' },
  { path: 'backupTeamIds', select: 'name email teamCode sector availability location' },
];

async function generateAlertCode() {
  const latest = await AidAlert.findOne().sort({ createdAt: -1 }).select('alertCode').lean();
  if (!latest?.alertCode) return 'AID-1002';
  const match = latest.alertCode.match(/(\d+)$/);
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1002;
  return `AID-${Math.max(nextNum, 1002)}`;
}

async function getPopulatedAlert(id) {
  return AidAlert.findById(id).populate(POPULATE_FIELDS).lean();
}

// GET /api/alerts
router.get('/', async (req, res, next) => {
  try {
    const { status, assignedTo } = req.query;
    const filter = {};

    if (status === 'active') {
      filter.status = { $in: ['dispatched', 'en_route', 'examining', 'escalated'] };
    } else if (status && ['dispatched', 'en_route', 'examining', 'resolved', 'escalated'].includes(String(status))) {
      filter.status = String(status);
    }

    if (assignedTo === 'me') {
      filter.assignedTeamId = req.user._id;
    }

    const alerts = await AidAlert.find(filter)
      .populate(POPULATE_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    const severityRank = { critical: 0, urgent: 1, normal: 2 };
    const statusRank = { escalated: 0, dispatched: 1, en_route: 2, examining: 3, resolved: 4 };

    alerts.sort((a, b) => {
      const aActive = a.status !== 'resolved' ? 0 : 1;
      const bActive = b.status !== 'resolved' ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      if (aActive === 0) {
        const sevDiff = (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
        if (sevDiff !== 0) return sevDiff;
        const stDiff = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
        if (stDiff !== 0) return stDiff;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return res.json({ alerts });
  } catch (err) {
    return next(err);
  }
});

// POST /api/alerts (dispatch nearest available aid team server-side)
router.post('/', async (req, res, next) => {
  try {
    const {
      cameraId,
      reason = 'Abnormal movement',
      severity = 'urgent',
      message,
      snapshotDataUrl = null,
      isThermalCapture = false,
      preferredTeamId = null,
    } = req.body;

    if (!cameraId || !mongoose.isValidObjectId(cameraId)) {
      return res.status(400).json({ message: 'A valid camera/enclosure is required.' });
    }

    const camera = await Camera.findById(cameraId).lean();
    if (!camera) {
      return res.status(404).json({ message: 'Selected camera/enclosure not found.' });
    }

    const [lng, lat] = camera.location.coordinates;
    const rankedAvailable = await rankNearestTeams(User, {
      lng,
      lat,
      availableOnly: true,
    });

    let assigned = rankedAvailable[0] || null;
    if (preferredTeamId && mongoose.isValidObjectId(preferredTeamId)) {
      const match = rankedAvailable.find((t) => t._id.toString() === String(preferredTeamId));
      if (match) assigned = match;
    }

    const backupTeamIds = rankedAvailable
      .filter((t) => !assigned || t._id.toString() !== assigned._id.toString())
      .slice(0, 3)
      .map((t) => t._id);

    const alertCode = await generateAlertCode();
    const safeSeverity = ['normal', 'urgent', 'critical'].includes(severity) ? severity : 'urgent';
    const finalMessage =
      (message && String(message).trim()) ||
      `Animal is not behaving normally in ${camera.enclosureName}. Immediate examination requested.`;

    const timeline = [
      {
        status: assigned ? 'dispatched' : 'escalated',
        note: assigned
          ? `Dispatched nearest available team: ${assigned.name} (${assigned.distanceMeters} m away, ETA ~${assigned.etaMinutes} min). Reason: ${reason}.`
          : `Alert raised with no available aid teams online. Waiting for escalation or manual assignment. Reason: ${reason}.`,
        actorId: req.user._id,
        actorName: req.user.name,
        timestamp: new Date(),
      },
    ];

    const created = await AidAlert.create({
      alertCode,
      cameraId: camera._id,
      cameraCode: camera.cameraCode,
      enclosureName: camera.enclosureName,
      species: camera.species,
      location: { type: 'Point', coordinates: [lng, lat] },
      reportedBy: req.user._id,
      assignedTeamId: assigned ? assigned._id : null,
      backupTeamIds,
      excludedTeamIds: [],
      distanceMeters: assigned ? assigned.distanceMeters : null,
      etaMinutes: assigned ? assigned.etaMinutes : null,
      reason: String(reason).trim(),
      severity: safeSeverity,
      message: finalMessage,
      snapshotDataUrl:
        typeof snapshotDataUrl === 'string' && snapshotDataUrl.startsWith('data:image/')
          ? snapshotDataUrl
          : null,
      isThermalCapture: Boolean(isThermalCapture),
      status: assigned ? 'dispatched' : 'escalated',
      timeline,
    });

    if (assigned) {
      const updatedTeam = await User.findByIdAndUpdate(
        assigned._id,
        {
          $set: {
            availability: 'busy',
            activeAlertId: created._id,
          },
        },
        { new: true }
      ).select('-passwordHash');

      emitEvent(req, 'team:availabilityUpdated', {
        teamId: updatedTeam._id.toString(),
        availability: updatedTeam.availability,
        team: updatedTeam,
      });
    }

    const populated = await getPopulatedAlert(created._id);
    emitEvent(req, 'alert:created', {
      alert: populated,
      assignedTeamId: assigned ? assigned._id.toString() : null,
    });

    return res.status(201).json({ alert: populated });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/alerts/:id/status
router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid alert ID.' });
    }

    const alert = await AidAlert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isAssigned =
      alert.assignedTeamId && alert.assignedTeamId.toString() === req.user._id.toString();

    if (!isAdmin && !isAssigned) {
      return res.status(403).json({
        message: 'Only the assigned Aid Team or an Admin can update this alert.',
      });
    }

    const { status, note, examOutcome, examNotes, medicationAction, reassignTeamId } = req.body;

    // Optional manual reassignment by admin
    if (reassignTeamId && isAdmin && mongoose.isValidObjectId(reassignTeamId)) {
      const newTeam = await User.findOne({ _id: reassignTeamId, role: 'aid_team' });
      if (!newTeam) {
        return res.status(404).json({ message: 'Target aid team not found.' });
      }
      const prevTeamId = alert.assignedTeamId;
      if (prevTeamId && prevTeamId.toString() !== newTeam._id.toString()) {
        const freed = await User.findByIdAndUpdate(
          prevTeamId,
          { $set: { availability: 'available', activeAlertId: null } },
          { new: true }
        ).select('-passwordHash');
        if (freed) {
          emitEvent(req, 'team:availabilityUpdated', { teamId: freed._id.toString(), team: freed });
        }
      }

      const dist = haversineMeters(newTeam.location.coordinates, alert.location.coordinates);
      const eta = estimateEtaMinutes(dist);
      alert.assignedTeamId = newTeam._id;
      alert.distanceMeters = dist;
      alert.etaMinutes = eta;
      if (alert.status === 'escalated') alert.status = 'dispatched';

      const busyTeam = await User.findByIdAndUpdate(
        newTeam._id,
        { $set: { availability: 'busy', activeAlertId: alert._id } },
        { new: true }
      ).select('-passwordHash');
      emitEvent(req, 'team:availabilityUpdated', { teamId: busyTeam._id.toString(), team: busyTeam });

      alert.timeline.push({
        status: alert.status,
        note: `Manually reassigned to ${newTeam.name} (${dist} m, ETA ~${eta} min).`,
        actorId: req.user._id,
        actorName: req.user.name,
        timestamp: new Date(),
      });
    }

    if (status !== undefined) {
      const validStatuses = ['dispatched', 'en_route', 'examining', 'resolved', 'escalated'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid alert status value.' });
      }
      alert.status = status;

      if (status === 'resolved') {
        alert.resolvedAt = new Date();
        if (examOutcome) alert.examOutcome = examOutcome;
        if (examNotes !== undefined) alert.examNotes = String(examNotes).trim();
        if (medicationAction !== undefined) {
          alert.medicationAction = String(medicationAction).trim();
        }

        if (alert.assignedTeamId) {
          const freed = await User.findByIdAndUpdate(
            alert.assignedTeamId,
            { $set: { availability: 'available', activeAlertId: null } },
            { new: true }
          ).select('-passwordHash');
          if (freed) {
            emitEvent(req, 'team:availabilityUpdated', {
              teamId: freed._id.toString(),
              availability: freed.availability,
              team: freed,
            });
          }
        }
      }

      const defaultNotes = {
        en_route: `${req.user.name} acknowledged and is en route to ${alert.enclosureName}.`,
        examining: `${req.user.name} arrived on site and is examining the animal.`,
        resolved: `Resolved with outcome: ${alert.examOutcome || 'Completed'}.${alert.examNotes ? ` Notes: ${alert.examNotes}` : ''}`,
        escalated: `Alert marked for escalation by ${req.user.name}.`,
        dispatched: `Alert status returned to dispatched.`,
      };

      alert.timeline.push({
        status,
        note: (note && String(note).trim()) || defaultNotes[status] || `Status changed to ${status}`,
        actorId: req.user._id,
        actorName: req.user.name,
        timestamp: new Date(),
      });
    } else if (note && String(note).trim()) {
      alert.timeline.push({
        status: alert.status,
        note: String(note).trim(),
        actorId: req.user._id,
        actorName: req.user.name,
        timestamp: new Date(),
      });
    }

    if (examNotes !== undefined && status !== 'resolved') {
      alert.examNotes = String(examNotes).trim();
    }
    if (examOutcome !== undefined && status !== 'resolved') {
      alert.examOutcome = examOutcome || null;
    }

    await alert.save();
    const populated = await getPopulatedAlert(alert._id);

    emitEvent(req, 'alert:updated', { alert: populated });
    return res.json({ alert: populated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/alerts/:id/escalate (reassign to next nearest available aid team)
router.post('/:id/escalate', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid alert ID.' });
    }

    const alert = await AidAlert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found.' });
    }
    if (alert.status === 'resolved') {
      return res.status(400).json({ message: 'Cannot escalate a resolved alert.' });
    }

    const prevTeamId = alert.assignedTeamId;
    const prevTeam = prevTeamId ? await User.findById(prevTeamId).select('-passwordHash') : null;

    if (prevTeamId) {
      const alreadyExcluded = alert.excludedTeamIds.some(
        (id) => id.toString() === prevTeamId.toString()
      );
      if (!alreadyExcluded) {
        alert.excludedTeamIds.push(prevTeamId);
      }
    }

    const [lng, lat] = alert.location.coordinates;
    const candidates = await rankNearestTeams(User, {
      lng,
      lat,
      excludeIds: alert.excludedTeamIds,
      availableOnly: true,
    });

    const nextTeam = candidates[0] || null;
    if (!nextTeam) {
      // No other available team right now — keep alert escalated and inform user
      alert.status = 'escalated';
      alert.timeline.push({
        status: 'escalated',
        note: `Escalation attempted by ${req.user.name}, but no other available aid team is currently online.`,
        actorId: req.user._id,
        actorName: req.user.name,
        timestamp: new Date(),
      });
      await alert.save();
      const populated = await getPopulatedAlert(alert._id);
      emitEvent(req, 'alert:updated', { alert: populated });
      return res.status(200).json({
        alert: populated,
        escalated: false,
        message: 'No other available aid teams are online right now.',
      });
    }

    // Free previous team (leave available if it was busy solely for this alert)
    if (prevTeam && prevTeam.activeAlertId?.toString() === alert._id.toString()) {
      prevTeam.availability = 'available';
      prevTeam.activeAlertId = null;
      await prevTeam.save();
      emitEvent(req, 'team:availabilityUpdated', {
        teamId: prevTeam._id.toString(),
        availability: prevTeam.availability,
        team: prevTeam,
      });
    }

    const assignedTeam = await User.findByIdAndUpdate(
      nextTeam._id,
      { $set: { availability: 'busy', activeAlertId: alert._id } },
      { new: true }
    ).select('-passwordHash');

    alert.assignedTeamId = assignedTeam._id;
    alert.backupTeamIds = candidates.slice(1, 4).map((t) => t._id);
    alert.distanceMeters = nextTeam.distanceMeters;
    alert.etaMinutes = nextTeam.etaMinutes;
    alert.status = 'dispatched';

    alert.timeline.push({
      status: 'escalated',
      note: `Escalated from ${prevTeam ? prevTeam.name : 'Unassigned'} to next nearest available team: ${assignedTeam.name} (${nextTeam.distanceMeters} m, ETA ~${nextTeam.etaMinutes} min).`,
      actorId: req.user._id,
      actorName: req.user.name,
      timestamp: new Date(),
    });

    await alert.save();

    emitEvent(req, 'team:availabilityUpdated', {
      teamId: assignedTeam._id.toString(),
      availability: assignedTeam.availability,
      team: assignedTeam,
    });

    const populated = await getPopulatedAlert(alert._id);
    emitEvent(req, 'alert:updated', { alert: populated });

    return res.json({
      alert: populated,
      escalated: true,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

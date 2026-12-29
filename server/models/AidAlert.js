import mongoose from 'mongoose';

const pointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  { _id: false }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      default: 'System',
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const aidAlertSchema = new mongoose.Schema(
  {
    alertCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    cameraId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camera',
      required: true,
    },
    cameraCode: {
      type: String,
      default: '',
      trim: true,
    },
    enclosureName: {
      type: String,
      required: true,
      trim: true,
    },
    species: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: pointSchema,
      required: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTeamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    backupTeamIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    excludedTeamIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    distanceMeters: {
      type: Number,
      default: null,
    },
    etaMinutes: {
      type: Number,
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['normal', 'urgent', 'critical'],
      default: 'urgent',
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    snapshotDataUrl: {
      type: String,
      default: null,
    },
    isThermalCapture: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['dispatched', 'en_route', 'examining', 'resolved', 'escalated'],
      default: 'dispatched',
    },
    examOutcome: {
      type: String,
      enum: ['Healthy', 'Under Observation', 'Needs Vet Treatment', 'Critical', null],
      default: null,
    },
    examNotes: {
      type: String,
      trim: true,
      default: '',
    },
    medicationAction: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

aidAlertSchema.index({ location: '2dsphere' });
aidAlertSchema.index({ status: 1, createdAt: -1 });
aidAlertSchema.index({ assignedTeamId: 1, status: 1 });

const AidAlert = mongoose.model('AidAlert', aidAlertSchema);
export default AidAlert;

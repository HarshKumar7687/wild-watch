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
      validate: {
        validator: (val) =>
          Array.isArray(val) &&
          val.length === 2 &&
          Number.isFinite(val[0]) &&
          Number.isFinite(val[1]),
        message: 'Coordinates must be [lng, lat].',
      },
    },
  },
  { _id: false }
);

const droneTelemetrySchema = new mongoose.Schema(
  {
    battery: { type: Number, min: 0, max: 100, default: 100 },
    altitudeM: { type: Number, min: 0, default: 40 },
    speedKmh: { type: Number, min: 0, default: 18 },
    headingDeg: { type: Number, min: 0, max: 360, default: 0 },
    patrolPath: {
      type: [[Number]],
      default: [],
    },
  },
  { _id: false }
);

const cameraSchema = new mongoose.Schema(
  {
    cameraCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    enclosureName: {
      type: String,
      required: true,
      trim: true,
    },
    zone: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['fixed', 'drone'],
      required: true,
      default: 'fixed',
    },
    species: {
      type: String,
      required: true,
      trim: true,
    },
    animalCount: {
      type: Number,
      min: 0,
      default: 1,
    },
    feedMode: {
      type: String,
      enum: ['procedural', 'local_video'],
      default: 'procedural',
    },
    videoUrl: {
      type: String,
      default: null,
      trim: true,
    },
    scenePreset: {
      type: String,
      enum: ['tiger', 'elephant', 'rhino', 'wolf', 'aviary', 'marsh'],
      default: 'tiger',
    },
    lightingMode: {
      type: String,
      enum: ['day', 'night'],
      default: 'day',
    },
    location: {
      type: pointSchema,
      required: true,
    },
    enclosurePolygon: {
      type: [[Number]],
      default: [],
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'maintenance'],
      default: 'online',
    },
    droneTelemetry: {
      type: droneTelemetrySchema,
      default: null,
    },
  },
  { timestamps: true }
);

cameraSchema.index({ location: '2dsphere' });
cameraSchema.index({ type: 1, status: 1 });

const Camera = mongoose.model('Camera', cameraSchema);
export default Camera;

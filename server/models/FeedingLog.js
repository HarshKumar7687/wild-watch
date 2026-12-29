import mongoose from 'mongoose';

const feedingLogSchema = new mongoose.Schema(
  {
    cameraId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camera',
      required: true,
    },
    enclosureName: {
      type: String,
      required: true,
      trim: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    isFed: {
      type: Boolean,
      default: false,
    },
    fedAt: {
      type: Date,
      default: null,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    quantity: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

feedingLogSchema.index({ cameraId: 1, dateKey: 1 }, { unique: true });
feedingLogSchema.index({ dateKey: -1, isFed: 1 });

const FeedingLog = mongoose.model('FeedingLog', feedingLogSchema);
export default FeedingLog;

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
          Number.isFinite(val[1]) &&
          val[0] >= -180 &&
          val[0] <= 180 &&
          val[1] >= -90 &&
          val[1] <= 90,
        message: 'Coordinates must be [lng, lat] within valid ranges.',
      },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'aid_team'],
      required: true,
      default: 'aid_team',
    },
    teamCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },
    sector: {
      type: String,
      trim: true,
      default: 'Sanctuary HQ',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'offline'],
      default: 'available',
    },
    location: {
      type: pointSchema,
      default: () => ({ type: 'Point', coordinates: [86.2, 22.9] }),
    },
    lastLocationUpdate: {
      type: Date,
      default: Date.now,
    },
    activeAlertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AidAlert',
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index({ location: '2dsphere' });
userSchema.index({ role: 1, availability: 1 });

userSchema.methods.toSafeObject = function toSafeObject() {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

const User = mongoose.model('User', userSchema);
export default User;

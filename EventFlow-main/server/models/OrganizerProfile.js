import mongoose from 'mongoose';

const organizerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      unique: true,
    },
    businessName: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    categories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    address: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    location: {
      lat: {
        type: Number,
      },
      lng: {
        type: Number,
      },
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    blockedDates: [
      {
        date: {
          type: Date,
          required: [true, 'Blocked date is required'],
        },
        reason: {
          type: String,
          trim: true,
          default: 'Unavailable',
        },
        _id: false,
      },
    ],
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

const OrganizerProfile = mongoose.model('OrganizerProfile', organizerProfileSchema);

export { OrganizerProfile };
export default OrganizerProfile;


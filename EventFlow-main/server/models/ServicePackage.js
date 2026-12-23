import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    filename: {
      type: String,
      required: [true, 'Image filename is required'],
      trim: true,
    },
  },
  { _id: false }
);

const youtubeVideoSchema = new mongoose.Schema(
  {
    videoId: {
      type: String,
      required: [true, 'YouTube videoId is required'],
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    thumbnail: {
      type: String,
      trim: true,
      default: '',
    },
    duration: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const servicePackageSchema = new mongoose.Schema(
  {
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: [true, 'Organizer profile is required'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required (in Taka)'],
      min: [0, 'Price must be greater than or equal to 0'],
    },
    capacity: {
      type: Number,
      min: [1, 'Capacity must be at least 1 person'],
    },
    inclusions: {
      type: [String],
      default: [],
    },
    setting: {
      type: String,
      enum: {
        values: ['indoor', 'outdoor', 'both'],
        message: 'Setting must be either indoor, outdoor, or both',
      },
      default: 'both',
      lowercase: true,
      trim: true,
    },
    images: {
      type: [imageSchema],
      default: [],
      validate: {
        validator: function (val) {
          return val.length <= 8;
        },
        message: 'A package cannot have more than 8 images',
      },
    },
    youtubeVideos: {
      type: [youtubeVideoSchema],
      default: [],
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries
servicePackageSchema.index({ organizer: 1, isActive: 1 });
servicePackageSchema.index({ category: 1, isActive: 1 });
servicePackageSchema.index({ price: 1 });
servicePackageSchema.index({ name: 'text', description: 'text' });

const ServicePackage = mongoose.model('ServicePackage', servicePackageSchema);

export { ServicePackage };
export default ServicePackage;


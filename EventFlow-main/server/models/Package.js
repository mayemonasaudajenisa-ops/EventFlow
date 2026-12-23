import mongoose from 'mongoose';

const packageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Package title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Package description is required'],
      trim: true,
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      trim: true,
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be a positive number'],
      index: true,
    },
    capacity: {
      type: Number,
      default: 100,
      min: 0,
    },
    inclusions: {
      type: [String],
      default: [],
    },
    indoorOutdoor: {
      type: String,
      enum: ['indoor', 'outdoor', 'both'],
      default: 'indoor',
    },
    photos: {
      type: [String],
      default: [],
    },
    youtubeVideoUrl: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City/Location is required'],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      lat: { type: Number, default: 23.8103 },
      lng: { type: Number, default: 90.4125 },
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      index: true,
    },
    organizerName: {
      type: String,
      trim: true,
      default: 'EventFlow Verified Organizer',
    },
    rating: {
      type: Number,
      default: 4.5,
      min: 0,
      max: 5,
      index: true,
    },
    reviewCount: {
      type: Number,
      default: 12,
      min: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound text index for powerful keyword searching
packageSchema.index({
  name: 'text',
  description: 'text',
  eventType: 'text',
  city: 'text',
  organizerName: 'text',
  inclusions: 'text',
});

const Package = mongoose.model('Package', packageSchema);

export { Package };
export default Package;

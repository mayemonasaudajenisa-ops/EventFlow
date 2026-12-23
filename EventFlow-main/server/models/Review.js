import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      required: [true, 'Package ID is required'],
      index: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    userName: {
      type: String,
      required: [true, 'Reviewer name is required'],
      trim: true,
      default: 'Verified Client',
    },
    userAvatar: {
      type: String,
      default: '',
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required (1-5 stars)'],
      min: 1,
      max: 5,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      default: 'Great Event Experience',
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required'],
      trim: true,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    eventDate: {
      type: Date,
      default: Date.now,
    },
    helpfulVotes: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Review = mongoose.model('Review', reviewSchema);

export { Review };
export default Review;

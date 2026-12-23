import Review from '../models/Review.js';
import Package from '../models/Package.js';
import OrganizerProfile from '../models/OrganizerProfile.js';

/**
 * Helper: Recalculate and update the average rating & count on Package and Organizer
 */
async function updateEntityRatings(packageId) {
  try {
    const stats = await Review.aggregate([
      { $match: { package: packageId } },
      {
        $group: {
          _id: '$package',
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
    ]);

    if (stats.length > 0) {
      const avg = Math.round(stats[0].averageRating * 10) / 10;
      const count = stats[0].reviewCount;

      const pkg = await Package.findByIdAndUpdate(
        packageId,
        { rating: avg, reviewCount: count },
        { new: true }
      );

      if (pkg?.organizer) {
        // Also update organizer's global rating
        const orgStats = await Package.aggregate([
          { $match: { organizer: pkg.organizer } },
          {
            $group: {
              _id: '$organizer',
              avgRating: { $avg: '$rating' },
              totalReviews: { $sum: '$reviewCount' },
            },
          },
        ]);

        if (orgStats.length > 0) {
          await OrganizerProfile.findByIdAndUpdate(pkg.organizer, {
            averageRating: Math.round(orgStats[0].avgRating * 10) / 10,
            reviewCount: orgStats[0].totalReviews,
          });
        }
      }
    }
  } catch (err) {
    console.error('Error updating entity ratings:', err.message);
  }
}

/**
 * @desc    Get all reviews and breakdown for a package
 * @route   GET /api/reviews/package/:packageId
 * @access  Public
 */
export const getPackageReviews = async (req, res) => {
  try {
    const { packageId } = req.params;

    const reviews = await Review.find({ package: packageId })
      .sort({ createdAt: -1 })
      .lean();

    // Rating breakdown (percentages & counts)
    const total = reviews.length;
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;

    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[star] = (counts[star] || 0) + 1;
      sum += r.rating;
    });

    const averageRating = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

    const breakdown = {
      5: { count: counts[5], percent: total > 0 ? Math.round((counts[5] / total) * 100) : 0 },
      4: { count: counts[4], percent: total > 0 ? Math.round((counts[4] / total) * 100) : 0 },
      3: { count: counts[3], percent: total > 0 ? Math.round((counts[3] / total) * 100) : 0 },
      2: { count: counts[2], percent: total > 0 ? Math.round((counts[2] / total) * 100) : 0 },
      1: { count: counts[1], percent: total > 0 ? Math.round((counts[1] / total) * 100) : 0 },
    };

    return res.status(200).json({
      success: true,
      count: total,
      averageRating,
      breakdown,
      reviews,
    });
  } catch (error) {
    console.error('Get package reviews error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve package reviews',
      error: error.message,
    });
  }
};

/**
 * @desc    Create a new verified review
 * @route   POST /api/reviews
 * @access  Public / Protected
 */
export const createReview = async (req, res) => {
  try {
    const {
      packageId,
      rating,
      title,
      comment,
      userName,
      eventDate,
      isVerified = true,
    } = req.body;

    if (!packageId) {
      return res.status(400).json({
        success: false,
        message: 'Package ID is required',
      });
    }

    const numRating = Number(rating);
    if (!numRating || numRating < 1 || numRating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Valid rating between 1 and 5 is required',
      });
    }

    if (!comment || !comment.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Review comment is required',
      });
    }

    const targetPackage = await Package.findById(packageId);
    if (!targetPackage) {
      return res.status(404).json({
        success: false,
        message: 'Package not found',
      });
    }

    const reviewerName = req.user?.name || userName || 'Verified Event Attendee';

    const newReview = await Review.create({
      package: packageId,
      organizer: targetPackage.organizer || null,
      user: req.user?._id || null,
      userName: reviewerName.trim(),
      userAvatar: req.user?.avatar || '',
      rating: numRating,
      title: title ? title.trim() : 'Outstanding Experience',
      comment: comment.trim(),
      isVerified: Boolean(isVerified),
      eventDate: eventDate ? new Date(eventDate) : new Date(),
    });

    // Recalculate package ratings
    await updateEntityRatings(packageId);

    const updatedPackage = await Package.findById(packageId);

    return res.status(201).json({
      success: true,
      message: 'Verified review submitted successfully!',
      review: newReview,
      packageStats: {
        rating: updatedPackage.rating,
        reviewCount: updatedPackage.reviewCount,
      },
    });
  } catch (error) {
    console.error('Create review error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit review',
      error: error.message,
    });
  }
};

/**
 * @desc    Vote helpful on a review
 * @route   POST /api/reviews/:id/helpful
 * @access  Public
 */
export const voteHelpful = async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $inc: { helpfulVotes: 1 } },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found',
      });
    }

    return res.status(200).json({
      success: true,
      helpfulVotes: review.helpfulVotes,
    });
  } catch (error) {
    console.error('Vote helpful error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to vote helpful',
      error: error.message,
    });
  }
};

/**
 * @desc    Seed sample verified reviews for packages
 * @route   POST /api/reviews/seed
 * @access  Public
 */
export const seedReviews = async (req, res) => {
  try {
    const existing = await Review.countDocuments();
    if (existing > 0 && req.query.force !== 'true') {
      return res.status(200).json({
        success: true,
        message: `Database already contains ${existing} reviews. Use ?force=true to re-seed.`,
      });
    }

    const packages = await Package.find();
    if (packages.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No packages found to attach reviews to.',
      });
    }

    const sampleFeedbacks = [
      {
        userName: 'Ayesha Siddiqua',
        rating: 5,
        title: 'Breathtaking Stage & Perfect Floral Arch!',
        comment: 'Everything was executed beyond our expectations. The guests could not stop talking about the floral entrance and lighting harmony. Highly recommended for luxury weddings!',
        isVerified: true,
      },
      {
        userName: 'Sabbir Ahmed',
        rating: 5,
        title: 'Seamless Sound Engineering & Execution',
        comment: 'Managed our 300+ attendee corporate summit with zero audio lag or AV glitch. Punctual, responsive, and incredibly professional team.',
        isVerified: true,
      },
      {
        userName: 'Nusrat Jahan',
        rating: 4,
        title: 'Vibrant Colors and Great Photography',
        comment: 'The Gaye Holud stage decor was super vivid and colorful. Photography team was very courteous. Delivered the deliverables on time.',
        isVerified: true,
      },
      {
        userName: 'Imtiaz Hossain',
        rating: 5,
        title: 'Electric Neon Setup for 25th Birthday',
        comment: 'The customized neon light sign, party lights, and smoke effects made the rooftop night unforgettable. Worth every taka spent!',
        isVerified: true,
      },
      {
        userName: 'Dr. Shahabuddin',
        rating: 4,
        title: 'Exquisite Beachside Ambience in Ctg',
        comment: 'Hosting our coastal reception with sea breeze and fairy canopy was a dream. Organizer managed weather-proofing very well.',
        isVerified: true,
      },
    ];

    let createdTotal = 0;
    for (const pkg of packages) {
      const reviewsForPkg = [
        sampleFeedbacks[0],
        sampleFeedbacks[1],
        sampleFeedbacks[Math.floor(Math.random() * sampleFeedbacks.length)],
      ];

      for (const f of reviewsForPkg) {
        await Review.create({
          package: pkg._id,
          organizer: pkg.organizer || null,
          userName: f.userName,
          rating: f.rating,
          title: f.title,
          comment: f.comment,
          isVerified: f.isVerified,
          eventDate: new Date(Date.now() - Math.floor(Math.random() * 60) * 86400000),
          helpfulVotes: Math.floor(Math.random() * 12),
        });
        createdTotal++;
      }
      await updateEntityRatings(pkg._id);
    }

    return res.status(201).json({
      success: true,
      message: `Successfully seeded ${createdTotal} verified reviews across all packages!`,
      count: createdTotal,
    });
  } catch (error) {
    console.error('Seed reviews error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to seed reviews',
      error: error.message,
    });
  }
};

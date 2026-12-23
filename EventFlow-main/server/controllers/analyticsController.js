import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import ServicePackage from '../models/ServicePackage.js';
import OrganizerProfile from '../models/OrganizerProfile.js';

/**
 * Parse `from` and `to` query strings into an inclusive Date range.
 * Defaults to the last 12 months when omitted.
 */
const parseDateRange = (from, to) => {
  const now = new Date();
  let toDate = now;
  let fromDate;

  if (to) {
    const parsedTo = new Date(to);
    if (Number.isNaN(parsedTo.getTime())) {
      return { error: 'Invalid "to" date. Expected format: YYYY-MM-DD.' };
    }
    parsedTo.setUTCHours(23, 59, 59, 999);
    toDate = parsedTo;
  }

  if (from) {
    const parsedFrom = new Date(from);
    if (Number.isNaN(parsedFrom.getTime())) {
      return { error: 'Invalid "from" date. Expected format: YYYY-MM-DD.' };
    }
    parsedFrom.setUTCHours(0, 0, 0, 0);
    fromDate = parsedFrom;
  } else {
    fromDate = new Date(toDate);
    fromDate.setUTCMonth(fromDate.getUTCMonth() - 12);
    fromDate.setUTCHours(0, 0, 0, 0);
  }

  if (fromDate > toDate) {
    return { error: '"from" date must be earlier than or equal to "to" date.' };
  }

  return { fromDate, toDate };
};

/**
 * @desc    Get analytics for the logged-in organizer
 * @route   GET /api/analytics/me?from=YYYY-MM-DD&to=YYYY-MM-DD
 * @access  Private (organizer)
 */
export const getMyAnalytics = async (req, res) => {
  try {
    const { fromDate, toDate, error } = parseDateRange(req.query.from, req.query.to);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Find the logged-in organizer's profile from req.user._id
    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id }).select('_id');
    if (!organizerProfile) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found for the current user.',
      });
    }

    const organizerUserId = new mongoose.Types.ObjectId(req.user._id);
    const organizerProfileId = new mongoose.Types.ObjectId(organizerProfile._id);

    const bookingDateFilter = {
      organizer: organizerUserId,
      createdAt: { $gte: fromDate, $lte: toDate },
    };

    const [
      bookingSummaryResult,
      bookingsByMonth,
      reviewSummaryResult,
      topPackages,
      packageViews,
    ] = await Promise.all([
      // 1. Total bookings, completed bookings, and completed-only revenue
      Booking.aggregate([
        { $match: bookingDateFilter },
        {
          $group: {
            _id: null,
            totalBookings: { $sum: 1 },
            completedBookings: {
              $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
            },
            totalRevenue: {
              $sum: {
                $cond: [{ $eq: ['$status', 'Completed'] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),

      // 2. Bookings and completed revenue grouped by YYYY-MM
      Booking.aggregate([
        { $match: bookingDateFilter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [{ $eq: ['$status', 'Completed'] }, '$totalAmount', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            month: '$_id',
            count: 1,
            revenue: 1,
          },
        },
      ]),

      // 3. Total stars & review count from Review (linked to OrganizerProfile._id)
      Review.aggregate([
        { $match: { organizer: organizerProfileId } },
        {
          $group: {
            _id: null,
            totalStars: { $sum: '$rating' },
            reviewCount: { $sum: 1 },
          },
        },
      ]),

      // 4. Top 5 packages with the most bookings
      Booking.aggregate([
        {
          $match: {
            ...bookingDateFilter,
            servicePackage: { $exists: true, $ne: null },
          },
        },
        {
          $group: {
            _id: '$servicePackage',
            bookings: { $sum: 1 },
          },
        },
        { $sort: { bookings: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'servicepackages',
            localField: '_id',
            foreignField: '_id',
            as: 'packageDoc',
          },
        },
        { $unwind: '$packageDoc' },
        {
          $project: {
            _id: 0,
            name: '$packageDoc.name',
            bookings: 1,
          },
        },
      ]),

      // 5. Package views from ServicePackage (linked to OrganizerProfile._id)
      ServicePackage.aggregate([
        { $match: { organizer: organizerProfileId } },
        { $sort: { views: -1 } },
        {
          $project: {
            _id: 0,
            name: 1,
            views: { $ifNull: ['$views', 0] },
          },
        },
      ]),
    ]);

    const bookingSummary = bookingSummaryResult[0] || {};
    const reviewSummary = reviewSummaryResult[0] || {};

    const totalBookings = bookingSummary.totalBookings || 0;
    const completedBookings = bookingSummary.completedBookings || 0;
    const totalRevenue = bookingSummary.totalRevenue || 0;

    const reviewCount = reviewSummary.reviewCount || 0;
    const totalStars = reviewSummary.totalStars || 0;
    const averageRating =
      reviewCount > 0 ? Number((totalStars / reviewCount).toFixed(2)) : 0;

    return res.status(200).json({
      success: true,
      data: {
        dateRange: {
          from: fromDate.toISOString(),
          to: toDate.toISOString(),
        },
        totalBookings,
        completedBookings,
        totalRevenue,
        averageRating,
        reviewCount,
        bookingsByMonth: bookingsByMonth || [],
        topPackages: topPackages || [],
        packageViews: packageViews || [],
      },
    });
  } catch (err) {
    console.error('Error fetching organizer analytics:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to load organizer analytics.',
      error: err.message,
    });
  }
};


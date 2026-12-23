import mongoose from 'mongoose';
import OrganizerProfile from '../models/OrganizerProfile.js';

/**
 * Helper: Validate and normalize YYYY-MM-DD date string to UTC midnight Date object
 */
const parseAndNormalizeDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return null;

  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const dateObj = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

  // Verify date arithmetic validity (e.g., handles leap years, month lengths)
  if (
    dateObj.getUTCFullYear() !== year ||
    dateObj.getUTCMonth() !== month - 1 ||
    dateObj.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    dateObj,
    dateStr: `${match[1]}-${match[2]}-${match[3]}`,
  };
};

/**
 * Helper: Validate YYYY-MM month string
 */
const parseMonth = (monthStr) => {
  if (!monthStr || typeof monthStr !== 'string') return null;

  const match = monthStr.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);

  if (month < 1 || month > 12) return null;

  const startOfMonth = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endOfMonth = new Date(Date.UTC(year, month - 1, daysInMonth, 23, 59, 59, 999));

  return {
    year,
    month,
    daysInMonth,
    startOfMonth,
    endOfMonth,
    monthStr: `${match[1]}-${match[2]}`,
  };
};

/**
 * Helper: Determine if a UTC midnight date is strictly before today's UTC midnight date
 */
const isDateInPast = (dateObj) => {
  const now = new Date();
  const todayUTC = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  return dateObj < todayUTC;
};

/**
 * Helper: Safely query the Booking model only if it exists
 */
const getBookingsFromModel = async (organizerId, startDate, endDate) => {
  try {
    let BookingModel = null;

    // 1. Check if model is already registered with Mongoose
    if (mongoose.models && mongoose.models.Booking) {
      BookingModel = mongoose.models.Booking;
    } else {
      // 2. Try dynamic import from server/models/Booking.js
      try {
        const imported = await import('../models/Booking.js');
        BookingModel = imported.default || imported.Booking;
      } catch {
        BookingModel = null;
      }
    }

    if (!BookingModel) {
      return [];
    }

    const paths = BookingModel.schema ? Object.keys(BookingModel.schema.paths) : [];
    const dateField =
      paths.find((p) => ['eventDate', 'date', 'bookingDate', 'startDate'].includes(p)) ||
      'date';
    const organizerField =
      paths.find((p) => ['organizer', 'organizerProfile'].includes(p)) || 'organizer';

    const query = {
      [organizerField]: organizerId,
    };

    if (startDate && endDate) {
      query[dateField] = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      query[dateField] = { $gte: startDate };
    }

    if (paths.includes('status')) {
      query.status = { $nin: ['cancelled', 'rejected'] };
    }

    const bookings = await BookingModel.find(query).select(`${dateField} status client user`);
    return bookings.map((b) => {
      const d = b[dateField];
      const formattedDate =
        d instanceof Date ? d.toISOString().split('T')[0] : String(d).split('T')[0];
      return {
        date: formattedDate,
        bookingId: b._id,
        status: b.status || 'confirmed',
      };
    });
  } catch (err) {
    console.warn('Booking model query skipped:', err.message);
    return [];
  }
};

/**
 * @desc    Get organizer's own calendar (blocked dates + booked dates from Booking model if exists)
 * @route   GET /api/calendar/me?month=YYYY-MM
 * @access  Private (Organizer only)
 */
export const getMyCalendar = async (req, res) => {
  try {
    const organizer = await OrganizerProfile.findOne({ user: req.user._id });
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found for your account',
      });
    }

    const { month } = req.query;
    let monthInfo = null;

    if (month) {
      monthInfo = parseMonth(month);
      if (!monthInfo) {
        return res.status(400).json({
          success: false,
          message: 'Invalid month format. Expected YYYY-MM (e.g. 2026-11)',
        });
      }
    }

    // Filter blocked dates
    let blockedDates = (organizer.blockedDates || []).map((b) => {
      const dateStr =
        b.date instanceof Date ? b.date.toISOString().split('T')[0] : String(b.date).split('T')[0];
      return {
        date: dateStr,
        reason: b.reason || 'Unavailable',
      };
    });

    if (monthInfo) {
      const monthPrefix = monthInfo.monthStr;
      blockedDates = blockedDates.filter((b) => b.date.startsWith(monthPrefix));
    }

    // Query booked dates from Booking model (if exists)
    const startDate = monthInfo ? monthInfo.startOfMonth : new Date();
    const endDate = monthInfo ? monthInfo.endOfMonth : null;
    const bookedDates = await getBookingsFromModel(organizer._id, startDate, endDate);

    res.status(200).json({
      success: true,
      month: monthInfo ? monthInfo.monthStr : 'all',
      blockedDates,
      bookedDates,
    });
  } catch (error) {
    console.error('Get my calendar error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving calendar',
      error: error.message,
    });
  }
};

/**
 * @desc    Block a date for the logged-in organizer
 * @route   POST /api/calendar/block
 * @access  Private (Organizer only)
 */
export const blockDate = async (req, res) => {
  try {
    const organizer = await OrganizerProfile.findOne({ user: req.user._id });
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found for your account',
      });
    }

    const { date, reason } = req.body;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date is required (format: YYYY-MM-DD)',
      });
    }

    const parsedDate = parseAndNormalizeDate(date);
    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Expected YYYY-MM-DD with valid calendar days',
      });
    }

    // 1. Reject past dates
    if (isDateInPast(parsedDate.dateObj)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot block past dates. Please select today or a future date.',
      });
    }

    // 2. Reject duplicate blocked dates
    const isAlreadyBlocked = (organizer.blockedDates || []).some((b) => {
      const existingDateStr =
        b.date instanceof Date ? b.date.toISOString().split('T')[0] : String(b.date).split('T')[0];
      return existingDateStr === parsedDate.dateStr;
    });

    if (isAlreadyBlocked) {
      return res.status(400).json({
        success: false,
        message: `Date ${parsedDate.dateStr} is already blocked on your calendar`,
      });
    }

    const blockedEntry = {
      date: parsedDate.dateObj,
      reason: reason && typeof reason === 'string' && reason.trim() ? reason.trim() : 'Unavailable',
    };

    organizer.blockedDates.push(blockedEntry);

    // Keep blocked dates sorted chronologically
    organizer.blockedDates.sort((a, b) => new Date(a.date) - new Date(b.date));

    await organizer.save();

    res.status(201).json({
      success: true,
      message: `Date ${parsedDate.dateStr} has been blocked successfully`,
      blockedDate: {
        date: parsedDate.dateStr,
        reason: blockedEntry.reason,
      },
    });
  } catch (error) {
    console.error('Block date error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error blocking date',
      error: error.message,
    });
  }
};

/**
 * @desc    Unblock a previously blocked date
 * @route   DELETE /api/calendar/block/:date
 * @access  Private (Organizer only)
 */
export const unblockDate = async (req, res) => {
  try {
    const organizer = await OrganizerProfile.findOne({ user: req.user._id });
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found for your account',
      });
    }

    const { date } = req.params;
    const parsedDate = parseAndNormalizeDate(date);
    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format in URL parameter. Expected YYYY-MM-DD',
      });
    }

    const initialLength = (organizer.blockedDates || []).length;
    organizer.blockedDates = (organizer.blockedDates || []).filter((b) => {
      const existingDateStr =
        b.date instanceof Date ? b.date.toISOString().split('T')[0] : String(b.date).split('T')[0];
      return existingDateStr !== parsedDate.dateStr;
    });

    if (organizer.blockedDates.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: `Date ${parsedDate.dateStr} was not found in your blocked dates`,
      });
    }

    await organizer.save();

    res.status(200).json({
      success: true,
      message: `Date ${parsedDate.dateStr} has been unblocked successfully`,
      unblockedDate: parsedDate.dateStr,
    });
  } catch (error) {
    console.error('Unblock date error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error unblocking date',
      error: error.message,
    });
  }
};

/**
 * @desc    Public calendar view for an organizer (status of each day: available, blocked, or booked)
 *          Preserves privacy: contains NO client or booking details
 * @route   GET /api/calendar/organizer/:organizerId?month=YYYY-MM
 * @access  Public
 */
export const getOrganizerCalendar = async (req, res) => {
  try {
    const { organizerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(organizerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid organizer ID format',
      });
    }


    const organizer = await OrganizerProfile.findOne({
      $or: [{ _id: organizerId }, { user: organizerId }],
    });

    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found',
      });
    }


    const now = new Date();
    const currentMonthStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const targetMonthStr = req.query.month || currentMonthStr;

    const monthInfo = parseMonth(targetMonthStr);
    if (!monthInfo) {
      return res.status(400).json({
        success: false,
        message: 'Invalid month format. Expected YYYY-MM (e.g. 2026-11)',
      });
    }

    // 1. Gather blocked dates for this month
    const blockedSet = new Set(
      (organizer.blockedDates || [])
        .map((b) =>
          b.date instanceof Date ? b.date.toISOString().split('T')[0] : String(b.date).split('T')[0]
        )
        .filter((d) => d.startsWith(monthInfo.monthStr))
    );

    // 2. Gather booked dates from Booking model (if exists) without client details
    const bookedList = await getBookingsFromModel(
      organizer._id,
      monthInfo.startOfMonth,
      monthInfo.endOfMonth
    );
    const bookedSet = new Set(bookedList.map((b) => b.date));

    // 3. Build day-by-day availability array for the requested month
    const days = [];
    let availableCount = 0;
    let blockedCount = 0;
    let bookedCount = 0;

    for (let day = 1; day <= monthInfo.daysInMonth; day++) {
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${monthInfo.monthStr}-${dayStr}`;

      let status = 'available';
      if (bookedSet.has(dateStr)) {
        status = 'booked';
        bookedCount++;
      } else if (blockedSet.has(dateStr)) {
        status = 'blocked';
        blockedCount++;
      } else {
        availableCount++;
      }

      days.push({
        date: dateStr,
        status, // 'available' | 'blocked' | 'booked'
      });
    }

    res.status(200).json({
      success: true,
      organizerId: organizer._id,
      month: monthInfo.monthStr,
      days,
      summary: {
        totalDays: monthInfo.daysInMonth,
        available: availableCount,
        blocked: blockedCount,
        booked: bookedCount,
      },
    });
  } catch (error) {
    console.error('Get organizer calendar error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving organizer calendar',
      error: error.message,
    });
  }
};

/**
 * @desc    Check if a specific date is available for an organizer
 * @route   GET /api/calendar/organizer/:organizerId/check?date=YYYY-MM-DD
 * @access  Public
 */
export const checkDateAvailability = async (req, res) => {
  try {
    const { organizerId } = req.params;
    const { date } = req.query;

    if (!mongoose.Types.ObjectId.isValid(organizerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid organizer ID format',
      });
    }

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date query parameter is required (format: YYYY-MM-DD)',
      });
    }

    const parsedDate = parseAndNormalizeDate(date);
    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Expected YYYY-MM-DD with valid calendar days',
      });
    }

    const organizer = await OrganizerProfile.findOne({
      $or: [{ _id: organizerId }, { user: organizerId }],
    });

    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found',
      });
    }

    // Check past date
    if (isDateInPast(parsedDate.dateObj)) {
      return res.status(200).json({
        success: true,
        organizerId: organizer._id,
        date: parsedDate.dateStr,
        isAvailable: false,
        status: 'past',
        message: 'This date is in the past and cannot be booked',
      });
    }

    // Check if blocked by organizer
    const isBlocked = (organizer.blockedDates || []).some((b) => {
      const bDateStr =
        b.date instanceof Date ? b.date.toISOString().split('T')[0] : String(b.date).split('T')[0];
      return bDateStr === parsedDate.dateStr;
    });

    if (isBlocked) {
      return res.status(200).json({
        success: true,
        organizerId: organizer._id,
        date: parsedDate.dateStr,
        isAvailable: false,
        status: 'blocked',
        message: 'Organizer is unavailable on this date',
      });
    }

    // Check if booked in Booking model (if exists)
    const bookings = await getBookingsFromModel(
      organizer._id,
      parsedDate.dateObj,
      new Date(parsedDate.dateObj.getTime() + 24 * 60 * 60 * 1000 - 1)
    );

    const isBooked = bookings.some((b) => b.date === parsedDate.dateStr);
    if (isBooked) {
      return res.status(200).json({
        success: true,
        organizerId: organizer._id,
        date: parsedDate.dateStr,
        isAvailable: false,
        status: 'booked',
        message: 'Organizer is already booked on this date',
      });
    }

    // Date is free and available
    res.status(200).json({
      success: true,
      organizerId: organizer._id,
      date: parsedDate.dateStr,
      isAvailable: true,
      status: 'available',
      message: 'Date is available for booking',
    });
  } catch (error) {
    console.error('Check date availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error checking date availability',
      error: error.message,
    });
  }
};


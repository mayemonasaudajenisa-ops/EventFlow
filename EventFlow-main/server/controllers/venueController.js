import mongoose from 'mongoose';
import Venue from '../models/Venue.js';
import { scrapeDialdaoVenues } from '../services/venueScraper.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @desc    Get paginated public venues with optional search and area filters
 * @route   GET /api/venues
 * @access  Public
 */
export const getVenues = async (req, res) => {
  try {
    const { search, area, page = 1, limit = 12 } = req.query;

    const filter = {};

    if (typeof search === 'string' && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: searchRegex }, { address: searchRegex }];
    }

    if (typeof area === 'string' && area.trim()) {
      filter.area = new RegExp(`^${escapeRegex(area.trim())}$`, 'i');
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [venues, total] = await Promise.all([
      Venue.find(filter)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Venue.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
      success: true,
      venues,
      page: pageNum,
      totalPages,
      total,
    });
  } catch (err) {
    console.error('Error in getVenues controller:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve venues',
      error: err.message,
    });
  }
};

/**
 * @desc    Get venue metadata (distinct sorted areas and newest lastScrapedAt)
 * @route   GET /api/venues/meta
 * @access  Public
 */
export const getVenueMeta = async (req, res) => {
  try {
    const [rawAreas, latestVenue] = await Promise.all([
      Venue.distinct('area', { area: { $exists: true, $nin: ['', null] } }),
      Venue.findOne().sort({ lastScrapedAt: -1 }).select('lastScrapedAt').lean(),
    ]);

    const areas = rawAreas
      .filter((a) => typeof a === 'string' && a.trim().length > 0)
      .map((a) => a.trim())
      .filter((a, idx, arr) => arr.indexOf(a) === idx)
      .sort((a, b) => a.localeCompare(b));

    const lastScrapedAt = latestVenue?.lastScrapedAt || null;

    return res.status(200).json({
      success: true,
      areas,
      lastScrapedAt,
    });
  } catch (err) {
    console.error('Error in getVenueMeta controller:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve venue metadata',
      error: err.message,
    });
  }
};

/**
 * @desc    Get a single venue by ID
 * @route   GET /api/venues/:id
 * @access  Public
 */
export const getVenueById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid venue ID format',
      });
    }

    const venue = await Venue.findById(id).lean();
    if (!venue) {
      return res.status(404).json({
        success: false,
        message: 'Venue not found',
      });
    }

    return res.status(200).json({
      success: true,
      venue,
    });
  } catch (err) {
    console.error('Error in getVenueById controller:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve venue',
      error: err.message,
    });
  }
};

/**
 * @desc    Scrape wedding venues from Dialdao and upsert into database
 * @route   POST /api/venues/scrape
 * @access  Private (admin)
 */
export const scrapeVenues = async (req, res) => {
  try {
    const counts = await scrapeDialdaoVenues();
    return res.status(200).json({
      success: true,
      message: 'Venue scrape completed',
      ...counts,
    });
  } catch (err) {
    console.error('Error in scrapeVenues controller:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to scrape venues',
      error: err.message,
    });
  }
};


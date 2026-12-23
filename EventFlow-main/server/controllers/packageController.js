import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import ServicePackage from '../models/ServicePackage.js';
import OrganizerProfile from '../models/OrganizerProfile.js';
import Category from '../models/Category.js';
import { uploadDir } from '../middleware/upload.js';
import {
  fetchYouTubeVideoDetails,
  resolveYouTubeVideosFromLinks,
} from '../utils/youtube.js';

/**
 * Helper: Safely delete local image files from server/uploads
 */
const deleteImageFiles = (images) => {
  if (!Array.isArray(images)) return;
  for (const img of images) {
    const filename =
      typeof img === 'string'
        ? img
        : img?.filename || (img?.url ? path.basename(img.url) : null);

    if (filename) {
      const filePath = path.join(uploadDir, filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (err) {
          console.error(`Failed to delete image file ${filePath}:`, err.message);
        }
      }
    }
  }
};

/**
 * Helper: Parse inclusions input (accepts Array, JSON-stringified array, or comma-separated string)
 */
const parseInclusions = (input) => {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input
      .flatMap((item) => {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            try {
              const parsed = JSON.parse(trimmed);
              return Array.isArray(parsed) ? parsed : [trimmed];
            } catch {
              return [trimmed];
            }
          }
          return [trimmed];
        }
        return [String(item).trim()];
      })
      .filter(Boolean);
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((s) => String(s).trim()).filter(Boolean);
        }
      } catch {
        // Fall back to comma-separated split
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return [];
};

/**
 * Helper: Parse YouTube videos (accepts Array, JSON string, or single object)
 */
const parseYouTubeVideos = (input) => {
  if (!input) return [];
  let parsed = input;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return [];
      }
    } else {
      return [];
    }
  }

  if (!Array.isArray(parsed)) {
    parsed = [parsed];
  }

  return parsed
    .filter((v) => v && typeof v === 'object' && v.videoId && String(v.videoId).trim())
    .map((v) => {
      const vid = String(v.videoId).trim();
      return {
        videoId: vid,
        title: v.title ? String(v.title).trim() : '',
        thumbnail: v.thumbnail
          ? String(v.thumbnail).trim()
          : `https://img.youtube.com/vi/${vid}/hqdefault.jpg`,
        duration: v.duration ? String(v.duration).trim() : '',
      };
    });
};

/**
 * @desc    Get preview details of a YouTube video (title, thumbnail, duration)
 * @route   POST /api/packages/youtube-preview
 * @access  Private (Organizer only)
 */
export const getYouTubePreview = async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({
        success: false,
        message: 'YouTube URL or video ID is required in request body { url }',
      });
    }

    const video = await fetchYouTubeVideoDetails(url);

    res.status(200).json({
      success: true,
      video,
    });
  } catch (error) {
    console.error('YouTube preview error:', error.message);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to fetch YouTube video details',
    });
  }
};

/**
 * @desc    Create a new service package
 * @route   POST /api/packages
 * @access  Private (Organizer only)
 */
export const createPackage = async (req, res) => {
  const uploadedFiles = req.files || [];

  try {
    const {
      category,
      name,
      description,
      price,
      capacity,
      inclusions,
      setting,
      youtubeVideos,
      youtubeLinks,
      isActive,
    } = req.body;


    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id });
    if (!organizerProfile) {
      deleteImageFiles(uploadedFiles);
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found for your account. Please complete your organizer application first.',
      });
    }


    if (!name || !name.trim()) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Package name is required',
      });
    }


    if (!category) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Category is required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(category)) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Invalid category ID format',
      });
    }

    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      deleteImageFiles(uploadedFiles);
      return res.status(404).json({
        success: false,
        message: 'Selected category does not exist',
      });
    }

    // 4. Validate price (in Taka)
    if (price === undefined || price === null || price === '') {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Price (in Taka) is required',
      });
    }

    const numericPrice = Number(price);
    if (isNaN(numericPrice) || numericPrice < 0) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Price must be a valid non-negative number',
      });
    }

    // 5. Validate capacity (optional)
    let parsedCapacity = undefined;
    if (capacity !== undefined && capacity !== null && capacity !== '') {
      parsedCapacity = Number(capacity);
      if (isNaN(parsedCapacity) || parsedCapacity < 1) {
        deleteImageFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: 'Capacity must be a positive number (minimum 1 person)',
        });
      }
    }

    // 6. Validate setting (indoor/outdoor/both)
    let parsedSetting = setting ? String(setting).toLowerCase().trim() : 'both';
    if (!['indoor', 'outdoor', 'both'].includes(parsedSetting)) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: "Setting must be 'indoor', 'outdoor', or 'both'",
      });
    }

    // 7. Format images from uploaded files
    const images = uploadedFiles.map((file) => ({
      url: `/uploads/${file.filename}`,
      filename: file.filename,
    }));

    if (images.length > 8) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'You can upload a maximum of 8 images',
      });
    }

    // 8. Parse inclusions and resolve youtube videos
    const parsedInclusions = parseInclusions(inclusions);

    let parsedYouTubeVideos = [];
    if (youtubeLinks !== undefined) {
      parsedYouTubeVideos = await resolveYouTubeVideosFromLinks(youtubeLinks);
    } else if (youtubeVideos !== undefined) {
      parsedYouTubeVideos = parseYouTubeVideos(youtubeVideos);
    }

    // 9. Create package document
    const servicePackage = await ServicePackage.create({
      organizer: organizerProfile._id,
      category,
      name: name.trim(),
      description: description ? description.trim() : '',
      price: numericPrice,
      capacity: parsedCapacity,
      inclusions: parsedInclusions,
      setting: parsedSetting,
      images,
      youtubeVideos: parsedYouTubeVideos,
      views: 0,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    const populated = await ServicePackage.findById(servicePackage._id)
      .populate('category', 'name isActive')
      .populate('organizer', 'businessName city verificationStatus');

    res.status(201).json({
      success: true,
      message: 'Service package created successfully',
      package: populated,
    });
  } catch (error) {
    deleteImageFiles(uploadedFiles);
    console.error('Create package error:', error);
    const isClientError =
      error.name === 'ValidationError' ||
      error.message.includes('YouTube') ||
      error.message.includes('Invalid');
    res.status(isClientError ? 400 : 500).json({
      success: false,
      message: error.message || 'Server error creating service package',
      error: error.message,
    });
  }
};

/**
 * @desc    Get all packages belonging to the logged-in organizer
 * @route   GET /api/packages/mine
 * @access  Private (Organizer only)
 */
export const getMyPackages = async (req, res) => {
  try {
    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id });
    if (!organizerProfile) {
      return res.status(200).json({
        success: true,
        count: 0,
        packages: [],
      });
    }

    const packages = await ServicePackage.find({ organizer: organizerProfile._id })
      .populate('category', 'name isActive')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: packages.length,
      packages,
    });
  } catch (error) {
    console.error('Get my packages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving your service packages',
      error: error.message,
    });
  }
};

/**
 * @desc    Get a single service package by ID (Public, increases view count)
 * @route   GET /api/packages/:id
 * @access  Public
 */
export const getPackageById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid package ID format',
      });
    }

    // Atomically increment view count by 1 and return updated document
    const packageItem = await ServicePackage.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { new: true }
    )
      .populate('category', 'name isActive')
      .populate({
        path: 'organizer',
        populate: {
          path: 'user',
          select: 'name email phone avatar city',
        },
      });

    if (!packageItem) {
      return res.status(404).json({
        success: false,
        message: 'Service package not found',
      });
    }

    res.status(200).json({
      success: true,
      package: packageItem,
    });
  } catch (error) {
    console.error('Get package by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving service package',
      error: error.message,
    });
  }
};

/**
 * @desc    Get all active service packages with optional search & filters
 * @route   GET /api/packages
 * @access  Public
 */
export const getAllPackages = async (req, res) => {
  try {
    const { category, setting, minPrice, maxPrice, search } = req.query;
    const filter = { isActive: true };

    if (category && mongoose.Types.ObjectId.isValid(category)) {
      filter.category = category;
    }

    if (setting && ['indoor', 'outdoor', 'both'].includes(setting.toLowerCase())) {
      filter.setting = setting.toLowerCase();
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && !isNaN(Number(minPrice))) {
        filter.price.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !isNaN(Number(maxPrice))) {
        filter.price.$lte = Number(maxPrice);
      }
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: searchRegex }, { description: searchRegex }];
    }

    const packages = await ServicePackage.find(filter)
      .populate('category', 'name isActive')
      .populate('organizer', 'businessName city')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: packages.length,
      packages,
    });
  } catch (error) {
    console.error('Get all packages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving packages',
      error: error.message,
    });
  }
};

/**
 * @desc    Update an existing service package
 * @route   PUT /api/packages/:id
 * @access  Private (Organizer only, own packages only)
 */
export const updatePackage = async (req, res) => {
  const uploadedFiles = req.files || [];

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: 'Invalid package ID format',
      });
    }

    // Find the package
    const packageItem = await ServicePackage.findById(id);
    if (!packageItem) {
      deleteImageFiles(uploadedFiles);
      return res.status(404).json({
        success: false,
        message: 'Service package not found',
      });
    }

    // Verify ownership: organizer must own this package
    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id });
    if (
      !organizerProfile ||
      packageItem.organizer.toString() !== organizerProfile._id.toString()
    ) {
      deleteImageFiles(uploadedFiles);
      return res.status(403).json({
        success: false,
        message: 'Not authorized: You can only edit your own service packages',
      });
    }

    const {
      name,
      description,
      price,
      capacity,
      category,
      setting,
      inclusions,
      youtubeVideos,
      youtubeLinks,
      isActive,
      removeImages,
      existingImages,
    } = req.body;

    // Validate name if provided
    if (name !== undefined) {
      if (!name || !name.trim()) {
        deleteImageFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: 'Package name cannot be empty',
        });
      }
      packageItem.name = name.trim();
    }

    // Validate category if provided
    if (category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        deleteImageFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID format',
        });
      }
      const categoryExists = await Category.findById(category);
      if (!categoryExists) {
        deleteImageFiles(uploadedFiles);
        return res.status(404).json({
          success: false,
          message: 'Selected category does not exist',
        });
      }
      packageItem.category = category;
    }

    // Validate price if provided
    if (price !== undefined) {
      const numericPrice = Number(price);
      if (isNaN(numericPrice) || numericPrice < 0) {
        deleteImageFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: 'Price must be a valid non-negative number',
        });
      }
      packageItem.price = numericPrice;
    }

    // Description
    if (description !== undefined) {
      packageItem.description = description.trim();
    }

    // Capacity
    if (capacity !== undefined) {
      if (capacity === '' || capacity === null) {
        packageItem.capacity = undefined;
      } else {
        const numericCapacity = Number(capacity);
        if (isNaN(numericCapacity) || numericCapacity < 1) {
          deleteImageFiles(uploadedFiles);
          return res.status(400).json({
            success: false,
            message: 'Capacity must be at least 1 person',
          });
        }
        packageItem.capacity = numericCapacity;
      }
    }

    // Setting
    if (setting !== undefined) {
      const parsedSetting = String(setting).toLowerCase().trim();
      if (!['indoor', 'outdoor', 'both'].includes(parsedSetting)) {
        deleteImageFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Setting must be 'indoor', 'outdoor', or 'both'",
        });
      }
      packageItem.setting = parsedSetting;
    }

    // Inclusions
    if (inclusions !== undefined) {
      packageItem.inclusions = parseInclusions(inclusions);
    }

    // YouTube videos
    if (youtubeLinks !== undefined) {
      packageItem.youtubeVideos = await resolveYouTubeVideosFromLinks(
        youtubeLinks,
        packageItem.youtubeVideos
      );
    } else if (youtubeVideos !== undefined) {
      packageItem.youtubeVideos = parseYouTubeVideos(youtubeVideos);
    }

    // Status
    if (isActive !== undefined) {
      packageItem.isActive = Boolean(isActive);
    }

    // Image management:
    // Determine which of the current images should be retained
    let currentImages = [...packageItem.images];

    // If explicit list of existingImages was provided
    if (existingImages !== undefined) {
      let parsedExisting = [];
      if (typeof existingImages === 'string') {
        try {
          parsedExisting = JSON.parse(existingImages);
        } catch {
          parsedExisting = [existingImages];
        }
      } else if (Array.isArray(existingImages)) {
        parsedExisting = existingImages;
      }

      const keptFilenames = parsedExisting.map((img) =>
        typeof img === 'string' ? img : img.filename
      );

      const toDelete = currentImages.filter(
        (img) => !keptFilenames.includes(img.filename)
      );
      deleteImageFiles(toDelete);

      currentImages = currentImages.filter((img) =>
        keptFilenames.includes(img.filename)
      );
    }

    // If removeImages list was provided
    if (removeImages !== undefined) {
      let toRemove = [];
      if (typeof removeImages === 'string') {
        try {
          toRemove = JSON.parse(removeImages);
        } catch {
          toRemove = removeImages.split(',').map((s) => s.trim());
        }
      } else if (Array.isArray(removeImages)) {
        toRemove = removeImages;
      }

      const imagesToDelete = currentImages.filter((img) =>
        toRemove.includes(img.filename) || toRemove.includes(img.url)
      );
      deleteImageFiles(imagesToDelete);

      currentImages = currentImages.filter(
        (img) => !toRemove.includes(img.filename) && !toRemove.includes(img.url)
      );
    }

    // Newly uploaded images
    const newImages = uploadedFiles.map((file) => ({
      url: `/uploads/${file.filename}`,
      filename: file.filename,
    }));

    if (currentImages.length + newImages.length > 8) {
      deleteImageFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: `Total package images cannot exceed 8. Currently retaining ${currentImages.length} images; cannot add ${newImages.length} more.`,
      });
    }

    packageItem.images = [...currentImages, ...newImages];

    await packageItem.save();

    const updated = await ServicePackage.findById(packageItem._id)
      .populate('category', 'name isActive')
      .populate('organizer', 'businessName city');

    res.status(200).json({
      success: true,
      message: 'Service package updated successfully',
      package: updated,
    });
  } catch (error) {
    deleteImageFiles(uploadedFiles);
    console.error('Update package error:', error);
    const isClientError =
      error.name === 'ValidationError' ||
      error.message.includes('YouTube') ||
      error.message.includes('Invalid');
    res.status(isClientError ? 400 : 500).json({
      success: false,
      message: error.message || 'Server error updating service package',
      error: error.message,
    });
  }
};

/**
 * @desc    Toggle or update the active status of a service package
 * @route   PATCH /api/packages/:id/status
 * @access  Private (Organizer only, own packages only)
 */
export const updatePackageStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid package ID format',
      });
    }

    const packageItem = await ServicePackage.findById(id);
    if (!packageItem) {
      return res.status(404).json({
        success: false,
        message: 'Service package not found',
      });
    }

    // Verify ownership
    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id });
    if (
      !organizerProfile ||
      packageItem.organizer.toString() !== organizerProfile._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized: You can only change status of your own service packages',
      });
    }

    // Set or toggle isActive status
    if (req.body.isActive !== undefined) {
      packageItem.isActive = Boolean(req.body.isActive);
    } else {
      packageItem.isActive = !packageItem.isActive;
    }

    await packageItem.save();

    res.status(200).json({
      success: true,
      message: `Package has been ${packageItem.isActive ? 'activated' : 'deactivated'} successfully`,
      package: packageItem,
    });
  } catch (error) {
    console.error('Update package status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating package status',
      error: error.message,
    });
  }
};

/**
 * @desc    Delete a service package and remove its image files from server/uploads
 * @route   DELETE /api/packages/:id
 * @access  Private (Organizer only, own packages only)
 */
export const deletePackage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid package ID format',
      });
    }

    const packageItem = await ServicePackage.findById(id);
    if (!packageItem) {
      return res.status(404).json({
        success: false,
        message: 'Service package not found',
      });
    }


    const organizerProfile = await OrganizerProfile.findOne({ user: req.user._id });
    if (
      !organizerProfile ||
      packageItem.organizer.toString() !== organizerProfile._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized: You can only delete your own service packages',
      });
    }


    deleteImageFiles(packageItem.images);


    await ServicePackage.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Service package and its image files deleted successfully',
    });
  } catch (error) {
    console.error('Delete package error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting service package',
      error: error.message,
    });
  }
};


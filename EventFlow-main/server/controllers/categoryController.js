import Category from '../models/Category.js';

/**
 * @desc    Get categories (active by default, or all with ?all=true / ?isActive=...)
 * @route   GET /api/categories
 * @access  Public
 */
export const getCategories = async (req, res) => {
  try {
    const { all, isActive } = req.query;
    const filter = {};

    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    } else if (all !== 'true') {
      // Default to returning active categories
      filter.isActive = { $ne: false };
    }

    const categories = await Category.find(filter).sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving categories',
      error: error.message,
    });
  }
};

/**
 * @desc    Create a new category
 * @route   POST /api/categories
 * @access  Public
 */
export const createCategory = async (req, res) => {
  try {
    const { name, isActive } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required',
      });
    }

    const trimmedName = name.trim();

    // Check case-insensitive duplicate
    const existingCategory = await Category.findOne({
      name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
    });

    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }

    const category = await Category.create({
      name: trimmedName,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category,
    });
  } catch (error) {
    // Handle Mongoose duplicate key error (code 11000)
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }

    console.error('Create category error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating category',
      error: error.message,
    });
  }
};

/**
 * @desc    Update / rename a category
 * @route   PUT /api/categories/:id or PATCH /api/categories/:id
 * @access  Admin
 */
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, isActive } = req.body;

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    if (name !== undefined) {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return res.status(400).json({
          success: false,
          message: 'Category name cannot be empty',
        });
      }

      // Check case-insensitive duplicate excluding current category
      const existing = await Category.findOne({
        _id: { $ne: id },
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'A category with this name already exists',
        });
      }

      category.name = trimmedName;
    }

    if (isActive !== undefined) {
      category.isActive = Boolean(isActive);
    }

    await category.save();

    res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }
    console.error('Update category error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating category',
      error: error.message,
    });
  }
};

/**
 * @desc    Deactivate or toggle category status
 * @route   PATCH /api/categories/:id/status
 * @access  Admin
 */
export const toggleCategoryStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    category.isActive = isActive !== undefined ? Boolean(isActive) : !category.isActive;
    await category.save();

    res.status(200).json({
      success: true,
      message: `Category ${category.isActive ? 'activated' : 'deactivated'} successfully`,
      category,
    });
  } catch (error) {
    console.error('Toggle category status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error toggling category status',
      error: error.message,
    });
  }
};



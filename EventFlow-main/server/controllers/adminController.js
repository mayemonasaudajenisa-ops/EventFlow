import User from '../models/User.js';
import OrganizerProfile from '../models/OrganizerProfile.js';
import Category from '../models/Category.js';

/**
 * @desc    Get all platform users with filtering & search
 * @route   GET /api/admin/users
 * @access  Admin
 */
export const getUsers = async (req, res) => {
  try {
    const { role, search, isActive } = req.query;
    const filter = {};

    if (role && role !== 'all') {
      filter.role = role;
    }

    if (isActive !== undefined && isActive !== 'all') {
      filter.isActive = isActive === 'true';
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { city: searchRegex },
        { phone: searchRegex },
      ];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error('Get admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving users',
      error: error.message,
    });
  }
};

/**
 * @desc    Suspend or reactivate a user account
 * @route   PATCH /api/admin/users/:id/status
 * @access  Admin
 */
export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await User.findById(id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Guard: Prevent the current admin from deactivating their own account
    if (req.user && req.user._id.toString() === user._id.toString()) {
      if (isActive === false || (isActive === undefined && user.isActive)) {
        return res.status(400).json({
          success: false,
          message: 'Security warning: You cannot suspend or deactivate your own administrator account.',
        });
      }
    }

    // Set or toggle isActive status
    user.isActive = isActive !== undefined ? Boolean(isActive) : !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User account has been ${user.isActive ? 'reactivated' : 'suspended'} successfully`,
      user,
    });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user status',
      error: error.message,
    });
  }
};

/**
 * @desc    Get all organizers with user & category details, filterable by status
 * @route   GET /api/admin/organizers or GET /api/admin/organizers/status/:status
 * @access  Admin
 */
export const getOrganizers = async (req, res) => {
  try {
    const status = req.params.status || req.query.status || req.query.verificationStatus;
    const { search } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      filter.verificationStatus = status;
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { businessName: searchRegex },
        { city: searchRegex },
        { address: searchRegex },
      ];
    }

    const organizers = await OrganizerProfile.find(filter)
      .populate('user', 'name email phone avatar city isActive role')
      .populate('categories', 'name isActive')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: organizers.length,
      organizers,
    });
  } catch (error) {
    console.error('Get admin organizers error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving organizers',
      error: error.message,
    });
  }
};

/**
 * @desc    Update organizer verification status (approve or reject with a reason)
 *          Approving also sets user's role to organizer
 * @route   PATCH /api/admin/organizers/:id or PATCH /api/admin/organizers/:id/status
 * @access  Admin
 */
export const updateOrganizerVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const status = (req.body.status || req.body.verificationStatus || '').toLowerCase();
    const reason = req.body.reason !== undefined ? req.body.reason : req.body.rejectionReason;

    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be pending, approved, or rejected',
      });
    }

    const organizer = await OrganizerProfile.findById(id);
    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: 'Organizer profile not found',
      });
    }

    organizer.verificationStatus = status;

    if (status === 'rejected') {
      organizer.rejectionReason = reason && typeof reason === 'string' ? reason.trim() : 'Application was rejected by administrator';
    } else if (status === 'approved') {
      // Clear rejection reason if approved
      organizer.rejectionReason = '';

      // Approving must also set that user's role to organizer
      await User.findByIdAndUpdate(organizer.user, { role: 'organizer' });
    } else if (status === 'pending') {
      organizer.rejectionReason = '';
    }

    await organizer.save();

    const updated = await OrganizerProfile.findById(id)
      .populate('user', 'name email phone avatar city isActive role')
      .populate('categories', 'name isActive');

    res.status(200).json({
      success: true,
      message: `Organizer application has been ${status} successfully`,
      organizer: updated,
    });
  } catch (error) {
    console.error('Update organizer verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating organizer verification status',
      error: error.message,
    });
  }
};

/**
 * @desc    Get dashboard metrics & summary counts for admin
 * @route   GET /api/admin/stats
 * @access  Admin
 */
export const getAdminStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalOrganizers,
      pendingOrganizers,
      totalCategories,
      activeCategories,
    ] = await Promise.all([
      User.countDocuments(),
      OrganizerProfile.countDocuments(),
      OrganizerProfile.countDocuments({ verificationStatus: 'pending' }),
      Category.countDocuments(),
      Category.countDocuments({ isActive: true }),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalOrganizers,
        pendingOrganizers,
        totalCategories,
        activeCategories,
      },
    });
  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving admin statistics',
      error: error.message,
    });
  }
};


import express from 'express';
import { updateProfile, updatePassword } from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import User from '../models/User.js';

const router = express.Router();

// Protected profile & password routes
router.put('/profile', protect, updateProfile);
router.put('/password', protect, updatePassword);

// Search users by name (for chat)
router.get('/search', protect, async (req, res) => {
  try {
    const q = req.query.q?.trim();
    if (!q) return res.json({ success: true, data: [] });
    const users = await User.find({
      _id: { $ne: req.user._id },
      isActive: true,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ],
    }).select('name email avatar role').limit(10);
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;


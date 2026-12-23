import express from 'express';
import passport from 'passport';
import { register, login, getMe, googleAuthCallback } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/register', register);
router.post('/login', login);

// Google OAuth routes (without sessions)
router.get(
  '/google',
  (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.status(500).json({
        success: false,
        message:
          'Google OAuth is not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file.',
      });
    }
    passport.authenticate('google', {
      scope: ['profile', 'email'],
      session: false,
      prompt: 'select_account',
    })(req, res, next);
  }
);

router.get(
  '/google/callback',
  (req, res, next) => {
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const failureTarget =
      clientUrl.endsWith('/oauth/callback') || clientUrl.endsWith('/login')
        ? clientUrl
        : `${clientUrl}/oauth/callback`;
    passport.authenticate('google', {
      session: false,
      failureRedirect: `${failureTarget}?error=oauth_failed`,
    })(req, res, next);
  },
  googleAuthCallback
);

// Protected routes
router.get('/me', protect, getMe);

export default router;


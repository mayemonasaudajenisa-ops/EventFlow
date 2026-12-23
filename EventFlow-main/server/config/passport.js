import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

// Only register GoogleStrategy if credentials are provided in environment
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          // 1. Extract primary email from Google profile
          const email = profile.emails?.[0]?.value?.toLowerCase();

          if (!email) {
            return done(new Error('No email found in Google account profile'), null);
          }

          // 2. Find existing user by email
          let user = await User.findOne({ email });

          if (user) {
            // Save or update googleId if not present or different
            let hasChanges = false;
            if (user.googleId !== profile.id) {
              user.googleId = profile.id;
              hasChanges = true;
            }

            // If user has no avatar, save their Google profile picture
            if (!user.avatar && profile.photos?.[0]?.value) {
              user.avatar = profile.photos[0].value;
              hasChanges = true;
            }

            if (hasChanges) {
              await user.save();
            }

            // Check if user account is deactivated
            if (!user.isActive) {
              return done(null, false, { message: 'account_deactivated' });
            }

            return done(null, user);
          }

          // 3. User does not exist, create a new record
          user = await User.create({
            name:
              profile.displayName ||
              `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim() ||
              'Google User',
            email,
            googleId: profile.id,
            avatar: profile.photos?.[0]?.value || '',
            role: 'user',
            isActive: true,
          });

          return done(null, user);
        } catch (error) {
          console.error('Passport Google Strategy error:', error);
          return done(error, null);
        }
      }
    )
  );
} else {
  console.warn(
    'Warning: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing. Google OAuth strategy is not initialized.'
  );
}

export default passport;

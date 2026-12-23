/**
 * Determine the destination route based on user role.
 * - user -> /dashboard
 * - organizer -> /organizer
 * - admin -> /admin
 */
export const getRoleRedirectPath = (role) => {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'organizer':
      return '/organizer';
    case 'user':
    default:
      return '/dashboard';
  }
};


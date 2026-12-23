/* oxlint-disable react/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Validate stored JWT on initial mount
  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem('token');

      if (!storedToken) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        // Axios request interceptor attaches the Authorization header automatically
        const response = await api.get('/auth/me');
        setUser(response.data.user);
        localStorage.setItem('user', JSON.stringify(response.data.user));
      } catch (error) {
        console.error('Session expired or invalid token:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Login: calls POST /api/auth/login, stores JWT & user
  const login = async (credentialsOrEmail, password) => {
    const payload =
      typeof credentialsOrEmail === 'object'
        ? credentialsOrEmail
        : { email: credentialsOrEmail, password };

    const response = await api.post('/auth/login', payload);
    const { token: receivedToken, user: receivedUser } = response.data;

    localStorage.setItem('token', receivedToken);
    localStorage.setItem('user', JSON.stringify(receivedUser));

    setToken(receivedToken);
    setUser(receivedUser);

    return response.data;
  };

  // Register: calls POST /api/auth/register, stores JWT & user
  const register = async (userData) => {
    const response = await api.post('/auth/register', userData);
    const { token: receivedToken, user: receivedUser } = response.data;

    localStorage.setItem('token', receivedToken);
    localStorage.setItem('user', JSON.stringify(receivedUser));

    setToken(receivedToken);
    setUser(receivedUser);

    return response.data;
  };

  // Logout: removes JWT & user from localStorage and resets state
  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  // Synchronize updated user profile across state and storage
  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  // Authenticate with a JWT received from OAuth redirect
  const loginWithToken = async (receivedToken) => {
    localStorage.setItem('token', receivedToken);
    setToken(receivedToken);

    try {
      const response = await api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${receivedToken}`,
        },
      });
      const receivedUser = response.data.user;

      localStorage.setItem('user', JSON.stringify(receivedUser));
      setUser(receivedUser);

      return receivedUser;
    } catch (error) {
      console.error('Failed to authenticate with token:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setToken(null);
      setUser(null);
      throw error;
    }
  };

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    loading,
    login,
    register,
    loginWithToken,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook for consuming auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;

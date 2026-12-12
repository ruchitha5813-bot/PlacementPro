import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('placementpro_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('placementpro_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleTokenRefresh = (event) => setToken(event.detail?.accessToken || null);
    window.addEventListener('placementpro:token-refreshed', handleTokenRefresh);
    return () => window.removeEventListener('placementpro:token-refreshed', handleTokenRefresh);
  }, []);

  useEffect(() => {
    async function verifyUser() {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.data);
            localStorage.setItem('placementpro_user', JSON.stringify(res.data.data));
          }
        } catch {
          logout();
        }
      }
      setLoading(false);
    }
    verifyUser();
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      const { user: userData, accessToken, refreshToken } = res.data.data;
      setSession(userData, accessToken, refreshToken);
      return { success: true, user: userData };
    }
    return { success: false, message: res.data.message };
  };

  const setSession = (userData, accessToken, refreshToken) => {
    setUser(userData);
    setToken(accessToken);
    localStorage.setItem('placementpro_token', accessToken);
    if (refreshToken) localStorage.setItem('placementpro_refresh_token', refreshToken);
    localStorage.setItem('placementpro_user', JSON.stringify(userData));
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('placementpro_refresh_token');
    if (refreshToken) api.post('/auth/logout', { token: refreshToken }).catch(() => {});
    setUser(null);
    setToken(null);
    localStorage.removeItem('placementpro_token');
    localStorage.removeItem('placementpro_refresh_token');
    localStorage.removeItem('placementpro_user');
  };

  const refreshMe = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.data);
        localStorage.setItem('placementpro_user', JSON.stringify(res.data.data));
      }
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role,
        token,
        isAuthenticated: !!user,
        loading,
        login,
        setSession,
        logout,
        refreshMe,
        setUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

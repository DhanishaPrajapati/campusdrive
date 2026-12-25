import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setOrganization(null);
  }, []);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setOrganization(data.organization);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshSession();
    const handler = () => clearSession();
    window.addEventListener('campusdrive:unauthorized', handler);
    return () => window.removeEventListener('campusdrive:unauthorized', handler);
  }, [refreshSession, clearSession]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    setStoredToken(data.token);
    setUser(data.user);
    setOrganization(data.organization);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setStoredToken(data.token);
    setUser(data.user);
    setOrganization(data.organization);
    return data;
  };

  const logout = () => {
    clearSession();
  };

  const updateOrganizationState = useCallback((nextOrg) => {
    if (nextOrg) setOrganization(nextOrg);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    if (nextUser) setUser(nextUser);
  }, []);

  const canWrite = user?.role === 'admin' || user?.role === 'member';
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        loading,
        isAuthenticated: Boolean(user),
        canWrite,
        isAdmin,
        login,
        register,
        logout,
        refreshSession,
        updateOrganizationState,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

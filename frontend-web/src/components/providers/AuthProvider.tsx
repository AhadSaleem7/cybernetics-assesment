'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AuthUser } from '@/types';
import { apiRequest } from '@/lib/apiClient';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('stockflow_token');
    if (!storedToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ success: boolean; data: AuthUser }>('/auth/me', {
        token: storedToken,
      });
      setToken(storedToken);
      setUser(res.data);
    } catch {
      localStorage.removeItem('stockflow_token');
      localStorage.removeItem('stockflow_user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback((newToken: string, newUser: AuthUser) => {
    localStorage.setItem('stockflow_token', newToken);
    localStorage.setItem('stockflow_user', JSON.stringify(newUser));
    document.cookie = `stockflow_role=${newUser.role}; path=/; max-age=7200; SameSite=Lax`;
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('stockflow_token');
    localStorage.removeItem('stockflow_user');
    document.cookie = 'stockflow_role=; path=/; max-age=0';
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, setSession, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

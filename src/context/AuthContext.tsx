import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setCsrfToken } from '../lib/api';
import type { Destination, UserProfile } from '../lib/types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  favoriteIds: Set<number>;
  favorites: Destination[];
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    home_city: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  toggleFavorite: (destinationId: number) => Promise<boolean>;
  refreshFavorites: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<Destination[]>([]);

  const refreshFavorites = useCallback(async () => {
    try {
      const res = await apiRequest<{ favorites: Destination[] }>('/api/favorites');
      setFavorites(res.favorites);
    } catch {
      setFavorites([]);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserProfile | null; csrfToken: string | null }>('/api/auth/me');
      setUser(res.user);
      setCsrfToken(res.csrfToken);
      if (res.user) {
        const favRes = await apiRequest<{ favorites: Destination[] }>('/api/favorites');
        setFavorites(favRes.favorites);
      } else {
        setFavorites([]);
      }
    } catch {
      setUser(null);
      setCsrfToken(null);
      setFavorites([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ user: UserProfile; csrfToken: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(res.user);
      setCsrfToken(res.csrfToken);
      await refreshFavorites();
      return res.user;
    },
    [refreshFavorites]
  );

  const register = useCallback(
    async (payload: { full_name: string; email: string; password: string; home_city: string }) => {
      const res = await apiRequest<{ user: UserProfile; csrfToken: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUser(res.user);
      setCsrfToken(res.csrfToken);
      setFavorites([]);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setCsrfToken(null);
    setFavorites([]);
  }, []);

  const toggleFavorite = useCallback(
    async (destinationId: number) => {
      const res = await apiRequest<{ saved: boolean }>('/api/favorites/toggle', {
        method: 'POST',
        body: JSON.stringify({ destination_id: destinationId }),
      });
      await refreshFavorites();
      return res.saved;
    },
    [refreshFavorites]
  );

  const favoriteIds = new Set(favorites.map((d) => d.id));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        favoriteIds,
        favorites,
        login,
        register,
        logout,
        refreshAuth,
        toggleFavorite,
        refreshFavorites,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

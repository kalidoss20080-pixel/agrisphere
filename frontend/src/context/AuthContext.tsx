import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  role: 'farmer' | 'expert' | 'buyer' | 'admin';
  phone: string;
  location: string;
  region: string;
  country: string;
  language: string;
  currency: string;
  measurement_unit: string;
  timezone_name: string;
  bio: string;
  onboarding_completed: boolean;
  is_active: boolean;
  is_demo: boolean;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (data: any) => Promise<UserProfile>;
  refreshUser: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<UserProfile>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => { throw new Error('Not initialized'); },
  register: async () => { throw new Error('Not initialized'); },
  refreshUser: async () => {},
  updateProfile: async () => { throw new Error('Not initialized'); },
  logout: () => {},
});

export function roleDashboardPath(role?: string): string {
  if (role === 'expert') return '/expert';
  if (role === 'buyer') return '/buyer';
  if (role === 'admin') return '/admin';
  return '/farmer';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('agrisphere_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<UserProfile>('/api/auth/me');
      setUser(me);
    } catch {
      localStorage.removeItem('agrisphere_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('agrisphere_token', res.access_token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: any) => {
    const res = await apiRequest<{ access_token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    localStorage.setItem('agrisphere_token', res.access_token);
    setUser(res.user);
    return res.user;
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    const updated = await apiRequest<UserProfile>('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    setUser(updated);
    return updated;
  };

  const logout = () => {
    localStorage.removeItem('agrisphere_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refreshUser, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

import { create } from 'zustand';
import { api } from '@/api/axios';

export interface User {
  id: number;
  username: string;
  role: string;
  org_id?: number;
  org_name?: string;
  org_slug?: string;
  is_active: boolean;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isHydrating: boolean;
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  hydrateUser: () => Promise<User | null>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  user: null,
  isHydrating: false,
  setToken: (token) => {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
    set({ token });
  },
  setUser: (user) => set({ user }),
  hydrateUser: async () => {
    const token = get().token;
    if (!token) {
      set({ user: null, isHydrating: false });
      return null;
    }
    set({ isHydrating: true });
    try {
      const response = await api.get<User>('/api/auth/me');
      set({ user: response.data, isHydrating: false });
      return response.data;
    } catch {
      localStorage.removeItem('token');
      set({ token: null, user: null, isHydrating: false });
      return null;
    }
  },
  logout: () => {
    localStorage.removeItem('token');
    set({ token: null, user: null, isHydrating: false });
  },
}));

import axios from 'axios';
import { useAuthStore } from '@/store/useAuthStore';

// Access environment variable or default to localhost
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401/403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        // Unauthorized - Clear token and redirect to login
        useAuthStore.getState().logout();
        window.location.href = '/login';
      } else if (error.response.status === 403) {
        // Forbidden
        console.error('Access Forbidden: You lack the required permissions.');
      }
    }
    return Promise.reject(error);
  }
);

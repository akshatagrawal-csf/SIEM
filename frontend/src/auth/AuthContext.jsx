/**
 * SIEM Analytics System — Authentication Context
 *
 * Provides centralized authentication state management for the entire React application.
 *
 * Architecture:
 *   - AuthContext: React Context exposing { user, token, isAuthenticated, isLoading, login, logout, getToken }
 *   - AuthProvider: Context provider wrapping the component tree, managing token lifecycle
 *   - useAuth: Consumer hook for components
 *   - getToken: Module-level accessor for non-React code (Axios interceptor, WebSocket service)
 *
 * Token Storage Strategy:
 *   sessionStorage is used instead of localStorage to limit token persistence to the
 *   active browser tab session. The token is cleared when the tab is closed, reducing
 *   the attack surface for token theft via XSS in a security-sensitive application.
 */
import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import axios from 'axios';
import { wsService } from '../services/websocket';

// ─── Module-Level Token Store ────────────────────────────────────────────────
// Accessible by non-React code (Axios interceptor, WebSocket service) via getToken()
let _currentToken = null;

/**
 * Module-level accessor for the current JWT access token.
 * Called by the Axios request interceptor and WebSocket service
 * to attach authentication credentials without requiring React context access.
 *
 * @returns {string|null} The current JWT access token, or null if unauthenticated.
 */
export function getToken() {
  return _currentToken;
}

// ─── Storage Keys ────────────────────────────────────────────────────────────
const STORAGE_KEY_TOKEN = 'siem_auth_token';
const STORAGE_KEY_USER  = 'siem_auth_user';

// ─── API Base URL ────────────────────────────────────────────────────────────
const rawBase = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext(null);

/**
 * React hook providing access to authentication state and actions.
 *
 * @returns {{ user: object|null, token: string|null, isAuthenticated: boolean, isLoading: boolean, login: Function, logout: Function, getToken: Function }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return context;
}

/**
 * AuthProvider — wraps the application component tree to provide authentication state.
 *
 * On mount, restores authentication state from sessionStorage if a token exists.
 * Exposes login() and logout() actions that manage token persistence and module-level state.
 */
export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);   // { username, role }
  const [token, setToken]     = useState(null);   // JWT access token string
  const [isLoading, setIsLoading] = useState(true); // True during initial hydration

  // ── Logout ──────────────────────────────────────────────────────────────
  /**
   * Clear all authentication state, disconnect WebSocket telemetry, and clear storage.
   * Components and services that depend on getToken() will see null immediately.
   */
  const logout = useCallback(() => {
    // 1. Explicitly disconnect WebSocket telemetry stream
    try {
      wsService.disconnect();
    } catch (e) {
      console.warn('[Auth] Error disconnecting WebSocket on logout:', e);
    }

    // 2. Clear storage credentials
    sessionStorage.removeItem(STORAGE_KEY_TOKEN);
    sessionStorage.removeItem(STORAGE_KEY_USER);

    // 3. Reset module-level accessor
    _currentToken = null;

    // 4. Reset React state
    setToken(null);
    setUser(null);
  }, []);

  // ── Hydrate auth state from sessionStorage on mount ─────────────────────
  useEffect(() => {
    try {
      const storedToken = sessionStorage.getItem(STORAGE_KEY_TOKEN);
      const storedUser  = sessionStorage.getItem(STORAGE_KEY_USER);

      if (storedToken && storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
        _currentToken = storedToken;
      }
    } catch (err) {
      // Corrupted storage — clear everything silently
      console.warn('[Auth] Failed to restore session, clearing stored credentials:', err);
      sessionStorage.removeItem(STORAGE_KEY_TOKEN);
      sessionStorage.removeItem(STORAGE_KEY_USER);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Listen for 401 Session Expiry events from Axios interceptor ───────
  useEffect(() => {
    const handleAuthExpired = () => {
      console.warn('[Auth] Session expired or 401 Unauthorized received. Logging out.');
      logout();
    };

    window.addEventListener('siem:auth-expired', handleAuthExpired);
    return () => {
      window.removeEventListener('siem:auth-expired', handleAuthExpired);
    };
  }, [logout]);

  // ── Login ───────────────────────────────────────────────────────────────
  /**
   * Authenticate against POST /api/auth/login and establish the session.
   *
   * @param {string} username
   * @param {string} password
   * @returns {Promise<{ username: string, role: string }>} Resolved user info on success.
   * @throws {Error} With a descriptive message on authentication failure.
   */
  const login = useCallback(async (username, password) => {
    const response = await axios.post(`${API_BASE}/auth/login`, {
      username,
      password,
    });

    const { access_token, username: returnedUsername, role } = response.data;

    // Persist to sessionStorage
    const userObj = { username: returnedUsername, role };
    sessionStorage.setItem(STORAGE_KEY_TOKEN, access_token);
    sessionStorage.setItem(STORAGE_KEY_USER, JSON.stringify(userObj));

    // Update React state
    setToken(access_token);
    setUser(userObj);

    // Update module-level accessor
    _currentToken = access_token;

    return userObj;
  }, []);

  // ── Context Value ───────────────────────────────────────────────────────
  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!token,
      isLoading,
      login,
      logout,
      getToken,
    }),
    [user, token, isLoading, login, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;

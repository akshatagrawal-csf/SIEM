import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Shield, Loader2 } from 'lucide-react';

/**
 * ProtectedRoute Component
 *
 * Route guard that enforces authentication before allowing access to protected pages.
 *
 * Behavior:
 * 1. While auth state is restoring (isLoading === true), renders a dark SOC-themed loading screen.
 * 2. If user is NOT authenticated, redirects to /login while preserving the original location in state.
 * 3. If user IS authenticated, renders child routes (via Outlet or children).
 */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // 1. Show loading indicator while session state is restoring from storage
  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-primary, #0a0e1a)',
          color: 'var(--text-primary, #f1f5f9)',
          gap: '16px',
        }}
      >
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'rgba(6, 182, 212, 0.1)',
            border: '1px solid rgba(6, 182, 212, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Shield size={26} style={{ color: 'var(--accent-primary, #06b6d4)' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-primary, #06b6d4)' }} />
          <span style={{ fontSize: '14px', color: 'var(--text-secondary, #94a3b8)' }}>
            Verifying SOC Security Credentials...
          </span>
        </div>
      </div>
    );
  }

  // 2. Redirect to /login if unauthenticated, preserving target location
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Render children or Outlet if authenticated
  return children ? children : <Outlet />;
}

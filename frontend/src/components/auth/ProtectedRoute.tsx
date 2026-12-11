import React, { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../../store/useAuthStore';

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

interface ProtectedRouteProps {
  requiredRole?: string;
}

/**
 * ProtectedRoute — wraps admin pages.
 *
 * - On page refresh, `accessToken` in memory is empty. Before redirecting to
 *   /admin/login, we silently call POST /auth/refresh (using the httpOnly
 *   refreshToken cookie) and GET /auth/me to restore the session.
 * - If refresh fails or role doesn't match, redirect to /admin/login.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ requiredRole }) => {
  const { isAuthenticated, user, setAuth, logout } = useAuthStore();
  const location = useLocation();
  const [checking, setChecking] = useState(!isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      setChecking(false);
      return;
    }

    let cancelled = false;

    const restoreSession = async () => {
      try {
        const refreshRes = await axios.post(
          `${BASE_URL}/api/v1/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const accessToken: string | undefined = refreshRes.data?.data?.accessToken;
        if (!accessToken) throw new Error('No access token');

        const meRes = await axios.get(`${BASE_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          withCredentials: true,
        });
        const me = meRes.data?.data;
        if (!me) throw new Error('No user profile');

        if (!cancelled) {
          setAuth(me, accessToken);
        }
      } catch {
        if (!cancelled) {
          logout();
        }
      } finally {
        if (!cancelled) {
          setChecking(false);
        }
      }
    };

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, setAuth, logout]);

  if (checking) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#0f1117] text-white/60 text-sm">
        <div className="flex items-center gap-3">
          <span className="w-4 h-4 rounded-full border-2 border-[#C5A059] border-t-transparent animate-spin" />
          <span>Restoring session…</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
};

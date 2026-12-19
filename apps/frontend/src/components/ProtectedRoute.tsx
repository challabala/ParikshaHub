import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  allowedRoles: string[];
  children: React.ReactElement;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps): React.ReactElement {
  const { isAuthenticated, isLoading, roles } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600 text-sm font-medium">Verifying session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const hasAccess = roles.some((r) => allowedRoles.includes(r));
  if (!hasAccess) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from '@/contexts/AuthContext.jsx';

const ProtectedRoute = ({ children, adminOnly = false, allowedRoles = null }) => {
  const { isAuthenticated, isAdmin, role, initialLoading } = useAuth();

  if (initialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Verificando acceso...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    if (!allowedRoles.includes(role)) {
      return <Navigate to={getDefaultRouteForRole(role)} replace />;
    }
  } else if (adminOnly && !isAdmin) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }

  return children;
};

export default ProtectedRoute;

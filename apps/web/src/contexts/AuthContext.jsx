import React, { createContext, useContext, useState, useEffect } from 'react';
import pb from '@/lib/pocketbaseClient.js';

const AuthContext = createContext(null);

export const ROLE_HIERARCHY = ['user', 'seller', 'admin', 'superadmin'];

export function getDefaultRouteForRole(role) {
  if (role === 'superadmin' || role === 'admin') return '/admin';
  if (role === 'seller') return '/seller';
  return '/dashboard';
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const unsubscribe = pb.authStore.onChange((token, model) => {
      if (active) {
        setCurrentUser(model && !model.suspended ? model : null);
      }
    });

    const init = async () => {
      if (pb.authStore.isValid) {
        try {
          // Keep the stored role, suspension status, and token validity in sync with PocketBase.
          const refreshed = await pb.collection('users').authRefresh({ $autoCancel: false });
          if (refreshed?.record?.suspended) {
            pb.authStore.clear();
          }
        } catch {
          pb.authStore.clear();
        }
      }
      if (active) {
        const model = pb.authStore.model;
        setCurrentUser(model && !model.suspended ? model : null);
        setInitialLoading(false);
      }
    };

    init();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    const authData = await pb.collection('users').authWithPassword(email, password, { $autoCancel: false });
    if (authData?.record?.suspended) {
      pb.authStore.clear();
      throw new Error('ACCOUNT_SUSPENDED');
    }
    setCurrentUser(authData.record);
    return authData;
  };

  const signup = async (email, password, passwordConfirm, name, phone = '') => {
    const record = await pb.collection('users').create(
      {
        email,
        password,
        passwordConfirm,
        name,
        phone,
        role: 'user',
        suspended: false,
        auth_provider: 'email',
      },
      { $autoCancel: false }
    );

    const authData = await pb.collection('users').authWithPassword(email, password, { $autoCancel: false });
    setCurrentUser(authData.record);
    return record;
  };

  const loginWithGoogle = async () => {
    const authData = await pb.collection('users').authWithOAuth2(
      {
        provider: 'google',
        createData: {
          role: 'user',
          suspended: false,
          auth_provider: 'google',
        },
      },
      undefined,
      undefined,
      { $autoCancel: false }
    );
    if (authData?.record?.suspended) {
      pb.authStore.clear();
      throw new Error('ACCOUNT_SUSPENDED');
    }
    setCurrentUser(authData.record);
    return authData;
  };

  const getOAuthProviders = async () => {
    try {
      const methods = await pb.collection('users').listAuthMethods({ $autoCancel: false });
      return methods?.oauth2?.providers || [];
    } catch {
      return [];
    }
  };

  const updateOwnProfile = async (updates) => {
    if (!currentUser?.id) return null;
    const updated = await pb.collection('users').update(currentUser.id, updates, { $autoCancel: false });
    setCurrentUser(updated);
    return updated;
  };

  const logout = () => {
    pb.authStore.clear();
    setCurrentUser(null);
  };

  const role = currentUser?.role || 'user';
  const isSuperAdmin = role === 'superadmin';
  const isAdmin = role === 'admin' || role === 'superadmin';
  const isSeller = role === 'seller';
  const isStaff = isAdmin || isSeller;

  const value = {
    currentUser,
    role,
    login,
    signup,
    loginWithGoogle,
    getOAuthProviders,
    updateOwnProfile,
    logout,
    isAuthenticated: !!currentUser,
    isSuperAdmin,
    isAdmin,
    isSeller,
    isStaff,
    initialLoading,
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

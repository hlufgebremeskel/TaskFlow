import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import authService from '../services/authService';
import { setSessionExpiredHandler } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      if (userRef.current) {
        setSessionExpiredMessage('Your session expired. Please sign in again.');
      }
      setUser(null);
    });

    return () => {
      setSessionExpiredHandler(null);
    };
  }, []);

  // Restore existing HttpOnly cookie session on initial load / page refresh
  useEffect(() => {
    let isMounted = true;

    async function bootstrapSession() {
      try {
        const currentUser = await authService.getCurrentUser();
        if (isMounted && currentUser) {
          setUser(currentUser);
          // Populate CSRF token in memory after a full browser refresh
          await authService.fetchCsrfToken().catch(() => {});
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    bootstrapSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const register = useCallback(async ({ fullName, email, password }) => {
    const registeredUser = await authService.register({
      fullName,
      email,
      password,
    });
    setSessionExpiredMessage('');
    setUser(registeredUser);
    return registeredUser;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const loggedInUser = await authService.login({ email, password });
    setSessionExpiredMessage('');
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setSessionExpiredMessage('');
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await authService.getCurrentUser();
    setUser(currentUser);
    return currentUser;
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage('');
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isInitializing,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
    register,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { authService } from '../services/auth.service';
import type { AuthContextValue, AuthUser, LoginFormData } from '../types/auth.types';
import { useLanguage, type Language } from '@/context/LanguageContext';

export const AuthContext = createContext<AuthContextValue | null>(null);

const isValidLang = (val: unknown): val is Language =>
  val === 'en' || val === 'gu' || val === 'hi';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hasFetched = useRef(false);
  const { setLanguage } = useLanguage();

  const applyUserLanguage = useCallback(
    (u: AuthUser | null) => {
      if (!u) return;
      const prefLang = u.preferences?.language;
      if (isValidLang(prefLang)) {
        setLanguage(prefLang);
        try {
          localStorage.setItem(`sbkt_language_${u.id}`, prefLang);
        } catch {
          // Ignore localStorage errors
        }
        return;
      }
      try {
        const userSaved = localStorage.getItem(`sbkt_language_${u.id}`);
        if (isValidLang(userSaved)) {
          setLanguage(userSaved);
          return;
        }
      } catch {
        // Ignore localStorage errors
      }
      setLanguage('en');
    },
    [setLanguage],
  );

  const refreshUser = useCallback(async () => {
    try {
      const u = await authService.me();
      setUser(u);
      applyUserLanguage(u);
    } catch {
      setUser(null);
    }
  }, [applyUserLanguage]);

  // On mount, check if the user is already logged in (cookie exists)
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;

    void authService
      .me()
      .then((u) => {
        setUser(u);
        applyUserLanguage(u);
      })
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, [applyUserLanguage]);

  const login = useCallback(
    async (data: LoginFormData) => {
      const u = await authService.login(data);
      setUser(u);
      applyUserLanguage(u);
    },
    [applyUserLanguage],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setLanguage('en');
  }, [setLanguage]);

  const value: AuthContextValue = {
    user,
    isLoading,
    isAuthenticated: user !== null,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

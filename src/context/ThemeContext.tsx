'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'goltree-theme';
const COOKIE_NAME = 'gt_theme';

function readCookieTheme(): ThemeMode | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)gt_theme=([^;]+)/);
  const val = match ? decodeURIComponent(match[1]) : null;
  if (val === 'light' || val === 'dark' || val === 'system') return val;
  return null;
}

function writeCookieTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname.toLowerCase();
  const maxAge = 60 * 60 * 24 * 365;
  const isGoltree = host === 'goltree.com' || host.endsWith('.goltree.com');
  const base = `${COOKIE_NAME}=${mode}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = base;
  if (isGoltree) {
    document.cookie = `${base}; domain=.goltree.com`;
  }
}

function resolveMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode === 'light' ? 'light' : 'dark';
}

function applyThemeToDom(actual: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', actual === 'dark');
  root.setAttribute('data-theme', actual);
  root.style.colorScheme = actual;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', actual === 'dark' ? '#0C0C0E' : '#F2F1EE');
  }
}

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  resolvedTheme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark');

  // Hydrate initial preference: cross-subdomain cookie takes precedence over localStorage
  useEffect(() => {
    const fromCookie = readCookieTheme();
    const fromStorage = (localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('apextrade-theme')) as ThemeMode | null;
    const validStorage =
      fromStorage === 'light' || fromStorage === 'dark' || fromStorage === 'system'
        ? fromStorage
        : null;
    const initial: ThemeMode = fromCookie || validStorage || 'dark';
    setThemeState(initial);
    if (!fromCookie && validStorage) {
      writeCookieTheme(validStorage);
    }
    const actual = resolveMode(initial);
    setResolvedTheme(actual);
    applyThemeToDom(actual);
  }, []);

  // Apply changes & watch OS preference + cross-tab storage sync
  useEffect(() => {
    const apply = () => {
      const actual = resolveMode(theme);
      setResolvedTheme(actual);
      applyThemeToDom(actual);
    };
    apply();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => {
      if (theme === 'system') apply();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const v = e.newValue;
      if (v === 'light' || v === 'dark' || v === 'system') {
        setThemeState(v);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const c = readCookieTheme();
        if (c && c !== theme) setThemeState(c);
      }
    };

    mq.addEventListener('change', onMq);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    const actual = resolveMode(mode);
    setResolvedTheme(actual);
    applyThemeToDom(actual);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {}
      writeCookieTheme(mode);
      window.dispatchEvent(new CustomEvent('goltree:theme-changed', { detail: actual }));
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

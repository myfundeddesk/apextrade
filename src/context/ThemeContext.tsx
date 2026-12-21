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
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';

  // Remove any legacy v2 theme cookies so all 4 subdomains share ONE canonical gt_theme cookie
  document.cookie = `gt_theme_v2=; path=/; max-age=0`;
  if (isGoltree) {
    document.cookie = `gt_theme_v2=; path=/; domain=.goltree.com; max-age=0`;
    // Clear any host-only gt_theme so domain=.goltree.com is always authoritative
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0`;
    document.cookie = `${COOKIE_NAME}=${mode}; path=/; domain=.goltree.com; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  } else {
    document.cookie = `${COOKIE_NAME}=${mode}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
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
    meta.setAttribute('content', actual === 'dark' ? '#0A0A0C' : '#F3F1EC');
  }
  // Notify native Android / iOS apps so status bar & floating capsule pill sync live
  try {
    const win = window as unknown as {
      GoltreeNative?: { setTheme?: (t: string) => void };
      webkit?: { messageHandlers?: { goltreeNative?: { postMessage: (p: Record<string, unknown>) => void } } };
    };
    win.GoltreeNative?.setTheme?.(actual);
    win.webkit?.messageHandlers?.goltreeNative?.postMessage?.({ action: 'setTheme', theme: actual });
  } catch {}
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

  useEffect(() => {
    try {
      localStorage.removeItem('goltree-theme-v2');
    } catch {}
    const fromCookie = readCookieTheme();
    const fromStorage = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    const validStorage =
      fromStorage === 'light' || fromStorage === 'dark' || fromStorage === 'system'
        ? fromStorage
        : null;
    const initial: ThemeMode = fromCookie || validStorage || 'dark';
    setThemeState(initial);
    if (!fromCookie) {
      writeCookieTheme(initial);
    }
    const actual = resolveMode(initial);
    setResolvedTheme(actual);
    applyThemeToDom(actual);
  }, []);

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
    const syncFromCookie = () => {
      const c = readCookieTheme();
      if (c && c !== theme) setThemeState(c);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncFromCookie();
    };

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('goltree-theme');
      bc.onmessage = (ev) => {
        const v = ev.data?.mode;
        if (v === 'light' || v === 'dark' || v === 'system') {
          setThemeState(v);
        }
      };
    } catch {}

    mq.addEventListener('change', onMq);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', syncFromCookie);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', syncFromCookie);
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        bc?.close();
      } catch {}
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
      try {
        const bc = new BroadcastChannel('goltree-theme');
        bc.postMessage({ mode });
        bc.close();
      } catch {}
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

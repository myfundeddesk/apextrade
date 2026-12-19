'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Check,
  Contrast,
  Eye,
  Focus,
  Globe,
  Hand,
  Languages,
  Link2,
  Minus,
  MousePointer2,
  Palette,
  PauseCircle,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  Sparkles,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';

type PlaceKey = 'public' | 'app' | 'terminal' | 'admin';
type LineHeightMode = 'normal' | 'relaxed' | 'loose';
type LetterSpacingMode = 'normal' | 'wide' | 'wider';
type ColorFilterMode = 'none' | 'mono' | 'invert' | 'warm';
type ProfileId = 'low-vision' | 'dyslexia' | 'focus' | 'motor' | 'elderly';

interface A11yConfigClient {
  enabled: boolean;
  places: Record<PlaceKey, boolean>;
  position: 'left' | 'right';
  offsetPx: number;
  features: {
    translate: boolean;
    readAloud: boolean;
    textSize: boolean;
    lineHeight: boolean;
    letterSpacing: boolean;
    dyslexiaFont: boolean;
    highContrast: boolean;
    readingGuide: boolean;
    bigCursor: boolean;
    highlightLinks: boolean;
    pauseAnimations: boolean;
    colorFilters: boolean;
    profiles: boolean;
  };
  languages: string[];
  statement: string;
  contactEmail: string;
}

interface A11yLanguage {
  code: string;
  name: string;
  native: string;
}

interface A11yPrefs {
  textSize: number;
  lineHeight: LineHeightMode;
  letterSpacing: LetterSpacingMode;
  dyslexiaFont: boolean;
  highContrast: boolean;
  colorFilter: ColorFilterMode;
  highlightLinks: boolean;
  bigCursor: boolean;
  readingGuide: boolean;
  pauseAnimations: boolean;
  lang: string;
  activeProfile: ProfileId | null;
}

const STORAGE_KEY = 'goltree-a11y-prefs';

const DEFAULT_PREFS: A11yPrefs = {
  textSize: 100,
  lineHeight: 'normal',
  letterSpacing: 'normal',
  dyslexiaFont: false,
  highContrast: false,
  colorFilter: 'none',
  highlightLinks: false,
  bigCursor: false,
  readingGuide: false,
  pauseAnimations: false,
  lang: 'en',
  activeProfile: null,
};

const FALLBACK_LANGUAGES: A11yLanguage[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'zh-CN', name: 'Chinese', native: '中文' },
];

const PROFILES: {
  id: ProfileId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  patch: Partial<A11yPrefs>;
}[] = [
  {
    id: 'low-vision',
    label: 'Low Vision',
    desc: '120% text, contrast & links',
    icon: Eye,
    patch: { textSize: 120, highContrast: true, highlightLinks: true },
  },
  {
    id: 'dyslexia',
    label: 'Dyslexia',
    desc: 'Legible font, spacing & guide',
    icon: BookOpen,
    patch: { dyslexiaFont: true, letterSpacing: 'wide', lineHeight: 'relaxed', readingGuide: true },
  },
  {
    id: 'focus',
    label: 'Focus / ADHD',
    desc: 'Pause motion & reading guide',
    icon: Focus,
    patch: { pauseAnimations: true, readingGuide: true },
  },
  {
    id: 'motor',
    label: 'Motor',
    desc: 'Large cursor & link targets',
    icon: Hand,
    patch: { bigCursor: true, highlightLinks: true },
  },
  {
    id: 'elderly',
    label: 'Elderly',
    desc: '125% text, open lines & cursor',
    icon: Sparkles,
    patch: { textSize: 125, lineHeight: 'relaxed', bigCursor: true },
  },
];

declare global {
  interface Window {
    goltreeTranslateInit?: () => void;
    google?: {
      translate?: {
        TranslateElement?: new (
          options: { pageLanguage: string; autoDisplay?: boolean; includedLanguages?: string },
          elementId: string
        ) => unknown;
      };
    };
  }
}

function detectPlace(pathname: string): PlaceKey {
  const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  if (pathname.startsWith('/webtrading') || host === 'tv.goltree.com') return 'terminal';
  if (pathname.startsWith('/admin') || host === 'admin.goltree.com') return 'admin';
  if (pathname.startsWith('/pa')) return 'app';
  return 'public';
}

function setGoogTransCookie(langCode: string) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname.toLowerCase();
  const rootDomain = host === 'goltree.com' || host.endsWith('.goltree.com') ? '.goltree.com' : '';

  if (langCode === 'en') {
    const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie = `googtrans=; ${expired}`;
    if (host) document.cookie = `googtrans=; ${expired}; domain=${host}`;
    if (rootDomain) document.cookie = `googtrans=; ${expired}; domain=${rootDomain}`;
    return;
  }

  const value = `/en/${langCode}`;
  document.cookie = `googtrans=${value}; path=/; SameSite=Lax`;
  if (rootDomain) {
    document.cookie = `googtrans=${value}; path=/; domain=${rootDomain}; SameSite=Lax`;
  }
}

function readSavedLangFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function applyPrefsToDocument(prefs: A11yPrefs) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.style.fontSize = prefs.textSize === 100 ? '' : `${prefs.textSize}%`;

  root.classList.toggle('a11y-lh-relaxed', prefs.lineHeight === 'relaxed');
  root.classList.toggle('a11y-lh-loose', prefs.lineHeight === 'loose');
  root.classList.toggle('a11y-ls-wide', prefs.letterSpacing === 'wide');
  root.classList.toggle('a11y-ls-wider', prefs.letterSpacing === 'wider');
  root.classList.toggle('a11y-dyslexia', prefs.dyslexiaFont);
  root.classList.toggle('a11y-high-contrast', prefs.highContrast);
  root.classList.toggle('a11y-links', prefs.highlightLinks);
  root.classList.toggle('a11y-cursor', prefs.bigCursor);
  root.classList.toggle('a11y-no-motion', prefs.pauseAnimations);
  root.classList.toggle('a11y-mono', prefs.colorFilter === 'mono');
  root.classList.toggle('a11y-invert', prefs.colorFilter === 'invert');
  root.classList.toggle('a11y-warm', prefs.colorFilter === 'warm');
}

function AccessibilityIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="4.8" r="1.8" fill="currentColor" stroke="none" />
      <path d="M5.5 8.5c2.2.7 4.3 1 6.5 1s4.3-.3 6.5-1" />
      <path d="M12 9.5v4.5" />
      <path d="M9 20l3-6 3 6" />
    </svg>
  );
}

export function AccessibilityWidget() {
  const pathname = usePathname() || '/';
  const [config, setConfig] = useState<A11yConfigClient | null>(null);
  const [availableLanguages, setAvailableLanguages] = useState<A11yLanguage[]>(FALLBACK_LANGUAGES);
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULT_PREFS);
  const [guideY, setGuideY] = useState<number>(220);
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [translatingCode, setTranslatingCode] = useState<string | null>(null);
  const translateLoadedRef = useRef(false);
  const pendingLangRef = useRef<string | null>(null);

  // Fetch live CMS accessibility settings & listen for sidebar/admin events
  useEffect(() => {
    let mounted = true;
    const loadConfig = () => {
      fetch('/api/cms/public', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!mounted || !data?.a11y) return;
          setConfig(data.a11y as A11yConfigClient);
          if (Array.isArray(data.availableLanguages) && data.availableLanguages.length > 0) {
            setAvailableLanguages(data.availableLanguages as A11yLanguage[]);
          }
        })
        .catch(() => {
          /* stay hidden on fetch failure */
        });
    };
    loadConfig();

    const onOpen = () => setOpen(true);
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<A11yConfigClient | undefined>).detail;
      if (detail && typeof detail === 'object' && 'enabled' in detail) {
        setConfig(detail);
      } else {
        loadConfig();
      }
    };
    window.addEventListener('goltree:open-a11y', onOpen);
    window.addEventListener('goltree:a11y-updated', onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('goltree:open-a11y', onOpen);
      window.removeEventListener('goltree:a11y-updated', onUpdated);
    };
  }, []);

  // Load persisted preferences on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const cookieLang = readSavedLangFromCookie();
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<A11yPrefs>;
        const merged: A11yPrefs = {
          ...DEFAULT_PREFS,
          ...parsed,
          lang: cookieLang || parsed.lang || 'en',
        };
        setPrefs(merged);
        applyPrefsToDocument(merged);
      } else if (cookieLang && cookieLang !== 'en') {
        const merged = { ...DEFAULT_PREFS, lang: cookieLang };
        setPrefs(merged);
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Apply & persist preference changes
  const updatePrefs = useCallback((updater: (prev: A11yPrefs) => A11yPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      applyPrefsToDocument(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const currentPlace = useMemo(() => detectPlace(pathname), [pathname]);
  const isVisible = Boolean(config && config.enabled && config.places?.[currentPlace]);

  // Trigger Google Translate select box cleanly
  const applyGoogleSelect = useCallback((code: string) => {
    let attempts = 0;
    const tick = () => {
      attempts += 1;
      const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
      if (combo) {
        combo.value = code === 'en' ? '' : code;
        combo.dispatchEvent(new Event('change', { bubbles: true }));
        setTranslatingCode(null);
        return;
      }
      if (attempts < 28) {
        window.setTimeout(tick, 140);
      } else {
        setTranslatingCode(null);
      }
    };
    tick();
  }, []);

  const ensureGoogleTranslateScript = useCallback(
    (targetLang: string, allowedCodes: string[]) => {
      pendingLangRef.current = targetLang;

      if (translateLoadedRef.current || document.getElementById('goltree-gtranslate-script')) {
        applyGoogleSelect(targetLang);
        return;
      }

      window.goltreeTranslateInit = () => {
        translateLoadedRef.current = true;
        const container = document.getElementById('google_translate_element');
        if (container && window.google?.translate?.TranslateElement) {
          container.innerHTML = '';
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'en',
              autoDisplay: false,
              includedLanguages: allowedCodes.filter((c) => c !== 'en').join(','),
            },
            'google_translate_element'
          );
          const nextLang = pendingLangRef.current;
          if (nextLang && nextLang !== 'en') {
            window.setTimeout(() => applyGoogleSelect(nextLang), 180);
          }
        }
      };

      const script = document.createElement('script');
      script.id = 'goltree-gtranslate-script';
      script.src = 'https://translate.google.com/translate_a/element.js?cb=goltreeTranslateInit';
      script.async = true;
      script.onerror = () => setTranslatingCode(null);
      document.body.appendChild(script);
    },
    [applyGoogleSelect]
  );

  // If user previously chose a non-English language and widget is visible with translate enabled, auto-load translator
  useEffect(() => {
    if (!isVisible || !config?.features?.translate) return;
    if (prefs.lang && prefs.lang !== 'en' && !translateLoadedRef.current) {
      ensureGoogleTranslateScript(prefs.lang, config.languages || []);
    }
  }, [isVisible, config, prefs.lang, ensureGoogleTranslateScript]);

  const handleSelectLanguage = useCallback(
    (code: string) => {
      setTranslatingCode(code);
      setGoogTransCookie(code);
      updatePrefs((prev) => ({ ...prev, lang: code }));

      if (code === 'en') {
        const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
        const wasTranslated =
          document.documentElement.classList.contains('translated-ltr') ||
          document.documentElement.classList.contains('translated-rtl');
        if (combo) {
          combo.value = 'en';
          combo.dispatchEvent(new Event('change', { bubbles: true }));
        }
        window.setTimeout(() => {
          setTranslatingCode(null);
          if (
            wasTranslated ||
            document.documentElement.classList.contains('translated-ltr') ||
            document.documentElement.classList.contains('translated-rtl')
          ) {
            window.location.reload();
          }
        }, 200);
        return;
      }

      ensureGoogleTranslateScript(code, config?.languages || []);
    },
    [config?.languages, ensureGoogleTranslateScript, updatePrefs]
  );

  // Keyboard shortcut: Alt + A toggles drawer, Esc closes
  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVisible]);

  // Reading Guide pointer tracking
  useEffect(() => {
    if (!prefs.readingGuide) return;
    const onMove = (e: PointerEvent) => {
      setGuideY(e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [prefs.readingGuide]);

  // Stop speech on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }

    const selection = window.getSelection()?.toString().trim();
    let textToRead = selection || '';
    if (!textToRead) {
      const mainEl = document.querySelector('main') || document.body;
      const headingsAndCopy = Array.from(mainEl.querySelectorAll('h1, h2, p'))
        .map((el) => (el as HTMLElement).innerText?.trim())
        .filter((t) => Boolean(t && t.length > 3))
        .slice(0, 12)
        .join('. ');
      textToRead = headingsAndCopy || document.title || 'Goltree multi-asset trading platform.';
    }

    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead.slice(0, 1800));
    utterance.rate = speechRate;
    if (prefs.lang && prefs.lang !== 'en') {
      utterance.lang = prefs.lang;
    }
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  };

  const handleApplyProfile = (profileId: ProfileId) => {
    const profile = PROFILES.find((p) => p.id === profileId);
    if (!profile) return;
    updatePrefs((prev) => {
      if (prev.activeProfile === profileId) {
        return { ...DEFAULT_PREFS, lang: prev.lang };
      }
      return {
        ...DEFAULT_PREFS,
        lang: prev.lang,
        ...profile.patch,
        activeProfile: profileId,
      };
    });
  };

  const handleResetAll = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    const hadForeignLang = prefs.lang !== 'en';
    setGoogTransCookie('en');
    updatePrefs(() => ({ ...DEFAULT_PREFS }));
    if (hadForeignLang) {
      window.setTimeout(() => window.location.reload(), 120);
    }
  };

  const activeCount = useMemo(() => {
    let count = 0;
    if (prefs.textSize !== 100) count++;
    if (prefs.lineHeight !== 'normal') count++;
    if (prefs.letterSpacing !== 'normal') count++;
    if (prefs.dyslexiaFont) count++;
    if (prefs.highContrast) count++;
    if (prefs.colorFilter !== 'none') count++;
    if (prefs.highlightLinks) count++;
    if (prefs.bigCursor) count++;
    if (prefs.readingGuide) count++;
    if (prefs.pauseAnimations) count++;
    if (prefs.lang !== 'en') count++;
    return count;
  }, [prefs]);

  const enabledLanguages = useMemo(() => {
    const allowed = new Set(config?.languages?.length ? config.languages : ['en']);
    allowed.add('en');
    const filtered = availableLanguages.filter((l) => allowed.has(l.code));
    return filtered.length > 0 ? filtered : [FALLBACK_LANGUAGES[0]];
  }, [availableLanguages, config?.languages]);

  if (!isVisible || !config) {
    return null;
  }

  const offsetDesktop = Math.max(16, Number(config.offsetPx) || 24);
  const offsetMobile = Math.max(offsetDesktop, 78);
  const isRight = config.position === 'right';
  const f = config.features;

  return (
    <>
      {/* Hidden mount node for Google Website Translator */}
      <div id="google_translate_element" className="hidden" aria-hidden="true" />

      {/* Smooth Horizontal Reading Guide Bar */}
      {prefs.readingGuide && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 right-0 z-[9990] transition-[top] duration-75 ease-out"
          style={{ top: `${Math.max(0, guideY - 18)}px` }}
        >
          <div className="h-9 w-full bg-[#C2A773]/[0.07] border-y border-[#C2A773]/65 shadow-[0_0_24px_rgba(194,167,115,0.16)]" />
        </div>
      )}

      {/* Floating Matte Obsidian-Gold Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Accessibility & Language (Alt+A)"
        aria-expanded={open}
        title="Accessibility & Language (Alt+A)"
        translate="no"
        style={
          {
            '--a11y-bottom-desktop': `${offsetDesktop}px`,
            '--a11y-bottom-mobile': `${offsetMobile}px`,
          } as React.CSSProperties
        }
        className={`notranslate a11y-fab fixed z-[9995] ${
          isRight ? 'right-4 sm:right-5' : 'left-4 sm:left-5'
        } h-11 w-11 sm:h-12 sm:w-12 rounded-full flex items-center justify-center bg-[#141418] text-[#D8BE88] border border-[#C2A773]/40 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.85)] hover:border-[#D8BE88]/75 hover:bg-[#1B1B22] active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]`}
      >
        <AccessibilityIcon className="w-5 h-5" />
        {activeCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9A8050] text-[#FAF9F6] text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0C0C0E] tabular-nums">
            {activeCount}
          </span>
        )}
      </button>

      {/* Matte Luxury Accessibility & Translation Drawer / Sheet */}
      {open && (
        <div
          translate="no"
          role="dialog"
          aria-modal="true"
          aria-label="Accessibility and Language Controls"
          className={`notranslate fixed inset-0 z-[9998] flex items-end sm:items-stretch ${
            isRight ? 'sm:justify-end' : 'sm:justify-start'
          }`}
        >
          {/* Backdrop */}
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          {/* Panel */}
          <div
            className={`relative z-10 w-full sm:w-[400px] sm:max-w-[92vw] max-h-[86vh] sm:max-h-none sm:h-full flex flex-col bg-[#FAF9F7] dark:bg-[#111115] text-stone-900 dark:text-[#F1F0EC] rounded-t-3xl sm:rounded-none ${
              isRight
                ? 'sm:border-l border-stone-300/80 dark:border-white/[0.08]'
                : 'sm:border-r border-stone-300/80 dark:border-white/[0.08]'
            } shadow-2xl overflow-hidden`}
          >
            {/* Mobile drag pill */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-stone-300 dark:bg-white/15" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-stone-200/90 dark:border-white/[0.07]">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#9E8453]/16 border border-[#9E8453]/30 text-[#947A49] dark:text-[#D4BA87] flex items-center justify-center shrink-0">
                  <AccessibilityIcon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold tracking-tight truncate">
                      Accessibility &amp; Language
                    </h2>
                    <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-stone-200/80 dark:bg-white/[0.06] text-stone-600 dark:text-[#98968F]">
                      Alt+A
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                    {activeCount > 0 ? `${activeCount} active adjustment${activeCount > 1 ? 's' : ''}` : 'Tailor Goltree to your comfort'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    title="Reset all adjustments"
                    className="h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 bg-stone-200/75 dark:bg-white/[0.06] text-stone-700 dark:text-[#D5D2CA] hover:bg-[#9E8453]/20 hover:text-[#947A49] dark:hover:text-[#D8BE88] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close accessibility menu"
                  className="h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.06] flex items-center justify-center text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* 1. Language Translator */}
              {f.translate && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                      <Languages className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                      <span>Language Translator</span>
                    </div>
                    {prefs.lang !== 'en' && (
                      <button
                        type="button"
                        onClick={() => handleSelectLanguage('en')}
                        className="text-[11px] font-semibold text-[#947A49] dark:text-[#C2A773] hover:underline"
                      >
                        Back to English
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {enabledLanguages.map((lang) => {
                      const active = prefs.lang === lang.code;
                      const loading = translatingCode === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          translate="no"
                          onClick={() => handleSelectLanguage(lang.code)}
                          className={`notranslate px-2.5 py-2 rounded-xl text-left border transition-colors ${
                            active
                              ? 'bg-[#9A8050] text-[#FAF9F6] border-[#C2A773]/40'
                              : 'bg-stone-100/90 dark:bg-[#17171D] text-stone-800 dark:text-[#E5E3DD] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{lang.native}</span>
                            {active && <Check className="w-3 h-3 shrink-0" />}
                          </div>
                          <div
                            className={`text-[10px] truncate mt-0.5 ${
                              active ? 'text-[#FAF9F6]/80' : 'text-stone-500 dark:text-[#8E8C84]'
                            }`}
                          >
                            {loading ? 'Loading...' : lang.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 2. 1-Tap Accessibility Profiles */}
              {f.profiles && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <Sparkles className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                    <span>1-Tap Profiles</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PROFILES.map((profile) => {
                      const Icon = profile.icon;
                      const active = prefs.activeProfile === profile.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => handleApplyProfile(profile.id)}
                          className={`p-3 rounded-2xl border text-left transition-all ${
                            active
                              ? 'bg-[#9E8453]/18 border-[#C2A773]/60 text-stone-900 dark:text-[#FAF9F6]'
                              : 'bg-stone-100/80 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`h-7 w-7 rounded-lg flex items-center justify-center ${
                                active
                                  ? 'bg-[#9A8050] text-[#FAF9F6]'
                                  : 'bg-stone-200/80 dark:bg-white/[0.06] text-stone-600 dark:text-[#C2A773]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            {active && (
                              <span className="h-5 w-5 rounded-full bg-[#9A8050] text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold mt-2">{profile.label}</div>
                          <div className="text-[10.5px] text-stone-500 dark:text-[#98968F] leading-snug mt-0.5">
                            {profile.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Read Aloud */}
              {f.readAloud && (
                <section className="p-3.5 rounded-2xl bg-stone-100/90 dark:bg-[#17171D] border border-stone-200/80 dark:border-white/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                      <div>
                        <div className="text-xs font-bold">Read Aloud</div>
                        <div className="text-[10.5px] text-stone-500 dark:text-[#98968F]">
                          Reads selected text or main page content
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                        speaking
                          ? 'bg-[#C9626A]/18 text-[#B8545C] dark:text-[#E5989F] border border-[#C9626A]/35'
                          : 'goltree-gold-btn'
                      }`}
                    >
                      {speaking ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                      <span>{speaking ? 'Stop' : 'Listen'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-200/80 dark:border-white/[0.06]">
                    <span className="text-stone-500 dark:text-[#98968F]">Voice speed</span>
                    <div className="flex items-center gap-1">
                      {[0.85, 1, 1.25].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setSpeechRate(rate)}
                          className={`px-2 py-0.5 rounded-md font-mono text-[11px] transition-colors ${
                            speechRate === rate
                              ? 'bg-[#9A8050] text-white'
                              : 'bg-stone-200/80 dark:bg-white/[0.06] text-stone-600 dark:text-[#98968F]'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* 4. Text & Typography */}
              {(f.textSize || f.lineHeight || f.letterSpacing || f.dyslexiaFont) && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <Type className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                    <span>Typography &amp; Reading</span>
                  </div>

                  {f.textSize && (
                    <div className="p-3.5 rounded-2xl bg-stone-100/90 dark:bg-[#17171D] border border-stone-200/80 dark:border-white/[0.07] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Text Size</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Decrease text size"
                            onClick={() =>
                              updatePrefs((p) => ({
                                ...p,
                                activeProfile: null,
                                textSize: Math.max(85, p.textSize - 5),
                              }))
                            }
                            className="h-7 w-7 rounded-lg bg-stone-200/80 dark:bg-white/[0.07] flex items-center justify-center hover:bg-[#9E8453]/25 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-11 text-center text-xs font-mono font-bold tabular-nums text-[#947A49] dark:text-[#D4BA87]">
                            {prefs.textSize}%
                          </span>
                          <button
                            type="button"
                            aria-label="Increase text size"
                            onClick={() =>
                              updatePrefs((p) => ({
                                ...p,
                                activeProfile: null,
                                textSize: Math.min(140, p.textSize + 5),
                              }))
                            }
                            className="h-7 w-7 rounded-lg bg-stone-200/80 dark:bg-white/[0.07] flex items-center justify-center hover:bg-[#9E8453]/25 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={85}
                        max={140}
                        step={5}
                        aria-label="Text size percentage"
                        value={prefs.textSize}
                        onChange={(e) =>
                          updatePrefs((p) => ({
                            ...p,
                            activeProfile: null,
                            textSize: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#9A8050] cursor-pointer"
                      />
                    </div>
                  )}

                  {f.lineHeight && (
                    <div className="p-3 rounded-2xl bg-stone-100/90 dark:bg-[#17171D] border border-stone-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Line Height</span>
                      <div className="inline-flex p-0.5 rounded-xl bg-stone-200/80 dark:bg-[#111115] border border-stone-300/60 dark:border-white/[0.06]">
                        {(['normal', 'relaxed', 'loose'] as LineHeightMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              updatePrefs((p) => ({ ...p, activeProfile: null, lineHeight: mode }))
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                              prefs.lineHeight === mode
                                ? 'bg-[#9A8050] text-white'
                                : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {f.letterSpacing && (
                    <div className="p-3 rounded-2xl bg-stone-100/90 dark:bg-[#17171D] border border-stone-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Letter Spacing</span>
                      <div className="inline-flex p-0.5 rounded-xl bg-stone-200/80 dark:bg-[#111115] border border-stone-300/60 dark:border-white/[0.06]">
                        {(['normal', 'wide', 'wider'] as LetterSpacingMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              updatePrefs((p) => ({ ...p, activeProfile: null, letterSpacing: mode }))
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                              prefs.letterSpacing === mode
                                ? 'bg-[#9A8050] text-white'
                                : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {f.dyslexiaFont && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePrefs((p) => ({
                          ...p,
                          activeProfile: null,
                          dyslexiaFont: !p.dyslexiaFont,
                        }))
                      }
                      className={`w-full p-3 rounded-2xl border flex items-center justify-between transition-colors ${
                        prefs.dyslexiaFont
                          ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                          : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold">
                        <BookOpen className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                        Dyslexia-Friendly Font
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          prefs.dyslexiaFont
                            ? 'bg-[#9A8050] text-white'
                            : 'bg-stone-200 dark:bg-white/[0.07] text-stone-500 dark:text-[#98968F]'
                        }`}
                      >
                        {prefs.dyslexiaFont ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}
                </section>
              )}

              {/* 5. Color & Contrast */}
              {(f.highContrast || f.colorFilters) && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <Palette className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                    <span>Color &amp; Contrast</span>
                  </div>

                  {f.highContrast && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePrefs((p) => ({
                          ...p,
                          activeProfile: null,
                          highContrast: !p.highContrast,
                        }))
                      }
                      className={`w-full p-3 rounded-2xl border flex items-center justify-between transition-colors ${
                        prefs.highContrast
                          ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                          : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold">
                        <Contrast className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                        High Contrast Mode
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          prefs.highContrast
                            ? 'bg-[#9A8050] text-white'
                            : 'bg-stone-200 dark:bg-white/[0.07] text-stone-500 dark:text-[#98968F]'
                        }`}
                      >
                        {prefs.highContrast ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}

                  {f.colorFilters && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'None' },
                          { id: 'mono', label: 'Grayscale' },
                          { id: 'invert', label: 'Invert' },
                          { id: 'warm', label: 'Warm' },
                        ] as { id: ColorFilterMode; label: string }[]
                      ).map((flt) => {
                        const active = prefs.colorFilter === flt.id;
                        return (
                          <button
                            key={flt.id}
                            type="button"
                            onClick={() =>
                              updatePrefs((p) => ({
                                ...p,
                                activeProfile: null,
                                colorFilter: flt.id,
                              }))
                            }
                            className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#9A8050] text-white border-[#C2A773]/40'
                                : 'bg-stone-100/90 dark:bg-[#17171D] text-stone-700 dark:text-[#D5D2CA] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                            }`}
                          >
                            {flt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* 6. Navigation & Focus Helpers */}
              {(f.highlightLinks || f.bigCursor || f.readingGuide || f.pauseAnimations) && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <Globe className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                    <span>Navigation &amp; Focus</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {f.highlightLinks && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs((p) => ({
                            ...p,
                            activeProfile: null,
                            highlightLinks: !p.highlightLinks,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-colors ${
                          prefs.highlightLinks
                            ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                            : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Link2 className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                          {prefs.highlightLinks && <Check className="w-3.5 h-3.5 text-[#C2A773]" />}
                        </div>
                        <div className="text-xs font-semibold mt-2">Highlight Links</div>
                      </button>
                    )}

                    {f.bigCursor && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs((p) => ({
                            ...p,
                            activeProfile: null,
                            bigCursor: !p.bigCursor,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-colors ${
                          prefs.bigCursor
                            ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                            : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <MousePointer2 className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                          {prefs.bigCursor && <Check className="w-3.5 h-3.5 text-[#C2A773]" />}
                        </div>
                        <div className="text-xs font-semibold mt-2">Big Cursor</div>
                      </button>
                    )}

                    {f.readingGuide && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs((p) => ({
                            ...p,
                            activeProfile: null,
                            readingGuide: !p.readingGuide,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-colors ${
                          prefs.readingGuide
                            ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                            : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <ScanLine className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                          {prefs.readingGuide && <Check className="w-3.5 h-3.5 text-[#C2A773]" />}
                        </div>
                        <div className="text-xs font-semibold mt-2">Reading Guide</div>
                      </button>
                    )}

                    {f.pauseAnimations && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs((p) => ({
                            ...p,
                            activeProfile: null,
                            pauseAnimations: !p.pauseAnimations,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-colors ${
                          prefs.pauseAnimations
                            ? 'bg-[#9E8453]/18 border-[#C2A773]/60'
                            : 'bg-stone-100/90 dark:bg-[#17171D] border-stone-200/80 dark:border-white/[0.07] hover:border-[#9E8453]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <PauseCircle className="w-4 h-4 text-[#9E8453] dark:text-[#C2A773]" />
                          {prefs.pauseAnimations && <Check className="w-3.5 h-3.5 text-[#C2A773]" />}
                        </div>
                        <div className="text-xs font-semibold mt-2">Pause Motion</div>
                      </button>
                    )}
                  </div>
                </section>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-stone-200/90 dark:border-white/[0.07] bg-stone-100/60 dark:bg-[#0E0E12] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="text-xs font-semibold text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset All
              </button>
              <Link
                href="/accessibility"
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-[#947A49] dark:text-[#C2A773] hover:underline"
              >
                Accessibility Statement →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

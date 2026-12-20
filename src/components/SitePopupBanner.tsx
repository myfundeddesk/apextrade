'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X, Sparkles, ArrowUpRight } from 'lucide-react';

interface PopupConfig {
  id: string;
  enabled: boolean;
  badge?: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaHref?: string;
  tone?: 'gold' | 'emerald' | 'crimson' | 'slate';
  places?: {
    public?: boolean;
    dashboard?: boolean;
    terminal?: boolean;
  };
}

function detectSiteArea(pathname: string): 'public' | 'dashboard' | 'terminal' | 'admin' {
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    if (h === 'admin.goltree.com') return 'admin';
    if (h === 'tv.goltree.com') return 'terminal';
    if (h === 'dash.goltree.com') return 'dashboard';
  }
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/webtrading')) return 'terminal';
  if (pathname.startsWith('/pa')) return 'dashboard';
  return 'public';
}

export function SitePopupBanner() {
  const pathname = usePathname() || '/';
  const [popup, setPopup] = useState<PopupConfig | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetch('/api/cms/public', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!alive || !d?.popup) return;
          const p = d.popup as PopupConfig;
          if (!p.enabled || !p.title) {
            setPopup(null);
            return;
          }
          const area = detectSiteArea(pathname);
          if (area === 'admin') {
            setPopup(null);
            return;
          }
          if (p.places && p.places[area] === false) {
            setPopup(null);
            return;
          }
          const key = `goltree-popup-dismissed-${p.id || p.title}`;
          try {
            if (localStorage.getItem(key) === '1') {
              setDismissed(true);
              return;
            }
          } catch {}
          setPopup(p);
          setDismissed(false);
        })
        .catch(() => {});
    };
    load();
    const onRefresh = () => load();
    window.addEventListener('goltree:popup-updated', onRefresh);
    return () => {
      alive = false;
      window.removeEventListener('goltree:popup-updated', onRefresh);
    };
  }, [pathname]);

  if (!popup || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(`goltree-popup-dismissed-${popup.id || popup.title}`, '1');
    } catch {}
  };

  const accentClass =
    popup.tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
      : popup.tone === 'crimson'
        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
        : popup.tone === 'slate'
          ? 'border-zinc-500/40 bg-zinc-500/10 text-zinc-200'
          : 'border-[#C2A773]/40 bg-[#C2A773]/12 text-[#D8BE8B]';

  return (
    <div
      role="dialog"
      aria-label={popup.title}
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-20 z-[75] max-w-sm rounded-2xl border border-[#2A2A32] bg-[#141418]/95 backdrop-blur-xl shadow-2xl p-4 text-[#F4F3EF] animate-in fade-in slide-in-from-bottom-3"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accentClass}`}>
          <Sparkles className="w-3 h-3" />
          {popup.badge || 'Goltree Update'}
        </span>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss announcement"
          className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <h3 className="mt-2.5 text-sm font-semibold text-white leading-snug">{popup.title}</h3>
      <p className="mt-1 text-xs text-zinc-300 leading-relaxed">{popup.body}</p>
      {popup.ctaLabel && popup.ctaHref && (
        <div className="mt-3 flex items-center gap-2">
          <a
            href={popup.ctaHref}
            onClick={dismiss}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C2A773] px-3.5 py-2 text-xs font-semibold text-[#0C0C0E] hover:bg-[#D2B986] transition"
          >
            {popup.ctaLabel}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-xl px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white transition"
          >
            Later
          </button>
        </div>
      )}
    </div>
  );
}

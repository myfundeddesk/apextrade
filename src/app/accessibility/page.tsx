import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  Keyboard,
  Languages,
  Mail,
  MousePointer2,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { ALL_A11Y_LANGUAGES, getCmsAndA11y } from '@/lib/cms';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Accessibility Statement — Goltree',
  description:
    'Goltree accessibility statement, WCAG 2.1 AA commitment, built-in assistive tools, keyboard shortcuts, and multilingual translation support.',
};

export default async function AccessibilityPage() {
  const { cms, a11y } = await getCmsAndA11y();

  const allowedLangs = new Set(['en', ...(a11y.languages || [])]);
  const activeLanguages = ALL_A11Y_LANGUAGES.filter((l) => allowedLangs.has(l.code));

  const toolGroups = [
    {
      title: 'Visual Comfort & Contrast',
      icon: Eye,
      items: [
        a11y.features.textSize && 'Dynamic text scaling from 85% up to 140%',
        a11y.features.highContrast && 'High-contrast WCAG AAA border & focus enhancement',
        a11y.features.colorFilters && 'Color filters: Grayscale, Smart Invert & Warm tint',
        a11y.features.profiles && 'One-tap Low Vision and Elderly visual presets',
      ].filter(Boolean) as string[],
    },
    {
      title: 'Reading & Cognitive Focus',
      icon: BookOpen,
      items: [
        a11y.features.dyslexiaFont && 'Dyslexia-friendly typography with generous word spacing',
        a11y.features.lineHeight && 'Adjustable line height (Normal, Relaxed, Loose)',
        a11y.features.letterSpacing && 'Adjustable letter spacing (Normal, Wide, Wider)',
        a11y.features.readingGuide && 'Pointer-tracked horizontal reading guide bar',
        a11y.features.pauseAnimations && 'Instant motion & animation pause for ADHD / vestibular comfort',
      ].filter(Boolean) as string[],
    },
    {
      title: 'Motor & Navigation Aids',
      icon: MousePointer2,
      items: [
        a11y.features.bigCursor && 'High-visibility oversized obsidian-gold pointer',
        a11y.features.highlightLinks && 'Clear underline & contrast emphasis on all links',
        'Full keyboard navigation with visible focus indicators',
        'Mobile-safe floating accessibility control positioned clear of bottom navigation',
      ].filter(Boolean) as string[],
    },
    {
      title: 'Voice & Multilingual Access',
      icon: Volume2,
      items: [
        a11y.features.readAloud && 'Built-in Read Aloud (Web Speech API) for selected or page text with adjustable speed',
        a11y.features.translate && `Instant real-time translation across ${activeLanguages.length} languages`,
        'Automatic local preference persistence across sessions',
      ].filter(Boolean) as string[],
    },
  ];

  const shortcuts = [
    { keys: ['Alt', 'A'], desc: 'Open or close the Accessibility & Language panel anywhere on Goltree' },
    { keys: ['Esc'], desc: 'Close any open drawer, modal, or navigation menu' },
    { keys: ['Tab'], desc: 'Move keyboard focus forward through interactive controls' },
    { keys: ['Shift', 'Tab'], desc: 'Move keyboard focus backward through interactive controls' },
    { keys: ['Enter'], desc: 'Activate the currently focused link or button' },
  ];

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip">
      <PublicHeader />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-12 pb-24 space-y-12">
        {/* Hero / Statement */}
        <section className="space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#9E8453]/14 border border-[#9E8453]/30 text-[11px] font-semibold text-[#856D41] dark:text-[#D4BA87]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>WCAG 2.1 Level AA · Inclusive Trading</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1]">
            Accessibility{' '}
            <span className="text-[#947A49] dark:text-[#C2A773]">Statement</span>
          </h1>

          <p className="text-base sm:text-lg text-stone-600 dark:text-[#A9A69E] leading-relaxed max-w-3xl">
            {a11y.statement}
          </p>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-[#9E8453]/16 border border-[#9E8453]/25 text-[#947A49] dark:text-[#D4BA87] flex items-center justify-center shrink-0">
                <Keyboard className="w-5 h-5" />
              </span>
              <div>
                <div className="text-sm font-bold">Instant Accessibility Controls</div>
                <p className="text-xs text-stone-500 dark:text-[#98968F] mt-0.5">
                  Press <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-white/[0.08] font-mono text-[11px] font-semibold">Alt</kbd> +{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-white/[0.08] font-mono text-[11px] font-semibold">A</kbd>{' '}
                  or tap the floating gold accessibility button at the corner of your screen to customize typography, contrast, voice reading, or language.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Supported Tools */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Built-In Assistive Tools</h2>
            <p className="text-sm text-stone-500 dark:text-[#98968F] mt-1">
              Every adjustment saves locally in your browser and applies immediately without interrupting your session.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {toolGroups.map((group) => {
              const Icon = group.icon;
              return (
                <div
                  key={group.title}
                  className="p-5 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] space-y-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-9 w-9 rounded-xl bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#947A49] dark:text-[#C2A773] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <h3 className="text-sm font-bold">{group.title}</h3>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] text-stone-600 dark:text-[#B5B2AA] leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#4DA37E] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Supported Languages */}
        {a11y.features.translate && activeLanguages.length > 0 && (
          <section className="p-6 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] space-y-4">
            <div className="flex items-center gap-2.5">
              <Languages className="w-5 h-5 text-[#947A49] dark:text-[#C2A773]" />
              <h2 className="text-lg font-bold tracking-tight">Supported Languages</h2>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-[#98968F]">
              Switch languages at any time inside the Accessibility &amp; Language drawer.
            </p>
            <div className="flex flex-wrap gap-2">
              {activeLanguages.map((lang) => (
                <span
                  key={lang.code}
                  translate="no"
                  className="notranslate inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-200/70 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.07] text-xs font-medium"
                >
                  <span className="font-semibold text-stone-900 dark:text-[#F1F0EC]">{lang.native}</span>
                  <span className="text-stone-500 dark:text-[#98968F]">({lang.name})</span>
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Keyboard Shortcuts */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Keyboard Shortcuts</h2>
          <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] divide-y divide-stone-200/80 dark:divide-white/[0.06] overflow-hidden">
            {shortcuts.map((sc) => (
              <div
                key={sc.keys.join('+')}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <span className="text-xs sm:text-sm text-stone-700 dark:text-[#D5D2CA]">{sc.desc}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {sc.keys.map((k, idx) => (
                    <React.Fragment key={k}>
                      <kbd className="px-2.5 py-1 rounded-lg bg-stone-200/80 dark:bg-[#1D1D24] border border-stone-300/80 dark:border-white/[0.1] font-mono text-xs font-bold text-stone-900 dark:text-[#E2C278]">
                        {k}
                      </kbd>
                      {idx < sc.keys.length - 1 && (
                        <span className="text-xs text-stone-400">+</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact & Feedback */}
        <section className="p-6 sm:p-8 rounded-3xl goltree-gold-card text-[#FAF9F6] space-y-4">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#F1E2BE]" />
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">Accessibility Support &amp; Feedback</h2>
          </div>
          <p className="text-sm text-[#FAF9F6]/85 leading-relaxed max-w-2xl">
            If you encounter any accessibility barrier on {cms.companyName} or need assistance with your trading account, verification, or terminal interface, please reach out directly. We aim to respond to all accessibility requests within 2 business days.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={`mailto:${a11y.contactEmail}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141418] text-[#E2C278] border border-[#E2C278]/35 text-xs sm:text-sm font-semibold hover:bg-[#1C1C22] transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>{a11y.contactEmail}</span>
            </a>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/22 text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              Return to Goltree Home →
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter cms={cms} />
    </div>
  );
}

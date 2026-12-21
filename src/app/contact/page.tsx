'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  LifeBuoy,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import { getAppUrls } from '@/lib/urls';

interface ContactCms {
  supportEmail: string;
  companyName: string;
  companyAddress: string;
  socialTelegram: string;
}

const DEFAULT_CONTACT_CMS: ContactCms = {
  supportEmail: 'support@goltree.com',
  companyName: 'Goltree Markets Ltd',
  companyAddress: '14 Bishopsgate, London EC2N 4BQ, United Kingdom',
  socialTelegram: 'https://t.me/goltree',
};

const TOPICS = [
  'Account & Onboarding',
  'Deposits & Withdrawals',
  'Trading & Execution',
  'KYC Verification',
  'Mobile App (Android / iOS)',
  'Partnerships & API',
] as const;

export default function ContactPage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [cms, setCms] = useState<ContactCms>(DEFAULT_CONTACT_CMS);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/cms/public', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.cms) {
          setCms({
            supportEmail: data.cms.supportEmail || DEFAULT_CONTACT_CMS.supportEmail,
            companyName: data.cms.companyName || DEFAULT_CONTACT_CMS.companyName,
            companyAddress: data.cms.companyAddress || DEFAULT_CONTACT_CMS.companyAddress,
            socialTelegram: data.cms.socialTelegram || DEFAULT_CONTACT_CMS.socialTelegram,
          });
        }
      })
      .catch(() => {
        /* defaults */
      });
    return () => {
      active = false;
    };
  }, []);

  const subjectLine = `[Goltree · ${topic}] Inquiry from ${name.trim() || 'Trader'}`;
  const draftBody = `Name: ${name.trim()}\nReply-To: ${email.trim()}\nTopic: ${topic}\n\n${message.trim()}`;
  const mailtoHref = `mailto:${cms.supportEmail}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(draftBody)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
    try {
      window.location.href = mailtoHref;
    } catch {
      /* ignore if browser blocks mailto */
    }
  };

  const copy = async (val: string, setter: (b: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(val);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-white/[0.065]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <Badge tone="amber">Direct Support Desk</Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Contact{' '}
              <span className="text-[#947A49] dark:text-[#C8AD79]">Goltree.</span>
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-[#A4A198] leading-relaxed max-w-2xl">
              Speak with our trading desk regarding accounts, deposits, KYC, mobile app builds, or institutional API access. Existing clients can track priority tickets directly in the portal.
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        {/* 4 Direct Contact Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <IconBadge tone="amber" size="md">
                <Mail className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-sm font-bold">Support Email</h2>
                <a
                  href={`mailto:${cms.supportEmail}`}
                  className="text-xs font-mono text-[#856D41] dark:text-[#D4BA87] hover:underline break-all mt-1 inline-block"
                >
                  {cms.supportEmail}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copy(cms.supportEmail, setCopiedEmail)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 dark:text-[#A4A198] hover:text-[#947A49] dark:hover:text-[#D4BA87] self-start"
            >
              {copiedEmail ? <Check className="w-3.5 h-3.5 text-[#4DA37E]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedEmail ? 'Email copied' : 'Copy address'}</span>
            </button>
          </Card>

          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <IconBadge tone="blue" size="md">
                <MessageCircle className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-sm font-bold">Telegram Desk</h2>
                <p className="text-xs text-stone-500 dark:text-[#98968F] mt-1">
                  Announcements &amp; direct community updates.
                </p>
              </div>
            </div>
            <a
              href={cms.socialTelegram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline self-start"
            >
              <span>Open Telegram</span>
              <ArrowRight className="w-3 h-3" />
            </a>
          </Card>

          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <IconBadge tone="emerald" size="md">
                <Clock className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-sm font-bold">Response SLA</h2>
                <p className="text-lg font-extrabold tabular-nums mt-0.5 text-[#347D5F] dark:text-[#6AB896]">
                  &lt; 2 hours avg
                </p>
              </div>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-[#8E8C84]">
              24/7 monitoring for live execution &amp; payouts.
            </p>
          </Card>

          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <IconBadge tone="violet" size="md">
                <MapPin className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-sm font-bold">Registered Office</h2>
                <p className="text-xs text-stone-600 dark:text-[#A4A198] leading-relaxed mt-1">
                  {cms.companyName}
                  <br />
                  {cms.companyAddress}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Form + Client Portal Ticket Card */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight">Send an inquiry</h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-[#98968F]">
                Fill out your message to launch your mail client pre-addressed to{' '}
                <span className="font-mono text-stone-700 dark:text-[#D5D2CA]">{cms.supportEmail}</span>, or copy the formatted draft with one click.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-stone-700 dark:text-[#C4C1B8]">
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F2F1EE] dark:bg-[#191920] border border-stone-300/80 dark:border-white/[0.09] focus:outline-none focus:border-[#9E8453]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-stone-700 dark:text-[#C4C1B8]">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F2F1EE] dark:bg-[#191920] border border-stone-300/80 dark:border-white/[0.09] focus:outline-none focus:border-[#9E8453]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-topic" className="block text-xs font-semibold text-stone-700 dark:text-[#C4C1B8]">
                  Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F2F1EE] dark:bg-[#191920] border border-stone-300/80 dark:border-white/[0.09] focus:outline-none focus:border-[#9E8453]"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="block text-xs font-semibold text-stone-700 dark:text-[#C4C1B8]">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your account number (if applicable) and how we can help..."
                  className="w-full p-3.5 rounded-xl text-sm bg-[#F2F1EE] dark:bg-[#191920] border border-stone-300/80 dark:border-white/[0.09] focus:outline-none focus:border-[#9E8453] resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="gold" size="md" className="rounded-full px-6">
                  <Send className="w-4 h-4" />
                  <span>Open in Email App</span>
                </Button>
                <button
                  type="button"
                  onClick={() => copy(`To: ${cms.supportEmail}\nSubject: ${subjectLine}\n\n${draftBody}`, setCopiedDraft)}
                  className="h-[42px] px-4 rounded-full bg-stone-200/80 dark:bg-[#1B1B22] border border-stone-300/80 dark:border-white/[0.09] text-xs font-semibold text-stone-800 dark:text-[#ECEAE4] inline-flex items-center gap-1.5 hover:border-[#9E8453]/60 transition-colors"
                >
                  {copiedDraft ? <Check className="w-3.5 h-3.5 text-[#4DA37E]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedDraft ? 'Message copied' : 'Copy formatted message'}</span>
                </button>
              </div>

              {submitted && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-[#4DA37E]/12 border border-[#4DA37E]/30 text-xs text-[#2D6E53] dark:text-[#86CFAF] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span>
                    Email draft prepared for <strong>{cms.supportEmail}</strong>. If your mail app didn&apos;t open automatically, use the direct link or Copy button above.
                  </span>
                  <a href={mailtoHref} className="font-bold underline whitespace-nowrap">
                    Retry mailto
                  </a>
                </div>
              )}
            </form>
          </Card>

          {/* Right: Authenticated Support Tickets + Helpful Links */}
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#121216] text-[#F4F3EF] border border-[#C2A773]/28 p-6 space-y-4">
              <div className="h-11 w-11 rounded-2xl bg-[#9E8453]/20 text-[#E6CE97] border border-[#C2A773]/30 flex items-center justify-center">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <Badge tone="amber">Fastest Option for Clients</Badge>
                <h2 className="text-lg font-bold tracking-tight pt-1">
                  Client Portal Support Tickets
                </h2>
                <p className="text-xs text-[#A8A59D] leading-relaxed">
                  Already have a Goltree account? Open a tracked support ticket tied directly to your verified profile for faster deposit, withdrawal, and execution resolution.
                </p>
              </div>
              <Link href={urls.paPath('/pa/support')} className="block">
                <Button variant="gold" size="md" className="w-full rounded-xl justify-between px-4">
                  <span>Open Support Tickets</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold">Quick Self-Service</h3>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link href="/faq" className="flex items-center justify-between text-stone-600 dark:text-[#A4A198] hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    <span>Browse Frequently Asked Questions</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
                <li>
                  <Link href="/status" className="flex items-center justify-between text-stone-600 dark:text-[#A4A198] hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    <span>Check Live System Status</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
                <li>
                  <Link href="/rules" className="flex items-center justify-between text-stone-600 dark:text-[#A4A198] hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    <span>Trading Conditions &amp; Margin Rules</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
                <li>
                  <Link href="/download" className="flex items-center justify-between text-stone-600 dark:text-[#A4A198] hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    <span>Android APK &amp; iOS Download Center</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
              </ul>
            </Card>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

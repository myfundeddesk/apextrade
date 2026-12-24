'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  FileCheck2,
  Landmark,
  Lock,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC]">
      <PublicHeader />

      <section className="hero-mesh border-b border-stone-300/60 dark:border-white/[0.065]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <IconBadge tone="rose" size="lg">
                <Scale className="w-6 h-6" />
              </IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge tone="green">Segregated Custody</Badge>
                  <Badge tone="blue">KYC &amp; AML Compliant</Badge>
                  <Badge tone="amber">Negative Balance Protection</Badge>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#181715] dark:text-[#F1F0EC]">
                  Legal &amp; Compliance
                </h1>
                <p className="text-sm text-stone-600 dark:text-[#98968F] mt-1.5">
                  Transparent risk disclosures, client fund protection, and security standards governing Goltree Markets.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <a
              href="#risk"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#9E8453]/14 text-[#856D41] dark:text-[#C4A974] border border-[#9E8453]/25 hover:bg-[#9E8453]/22 transition-colors"
            >
              Risk Disclosure
            </a>
            <a
              href="#privacy"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#6A8AB8]/14 text-[#425E85] dark:text-[#8AA6CF] border border-[#6A8AB8]/20 hover:bg-[#6A8AB8]/22 transition-colors"
            >
              Privacy, KYC &amp; AML
            </a>
            <a
              href="#security"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#4DA37E]/14 text-[#3B8C6B] dark:text-[#6AB896] border border-[#4DA37E]/20 hover:bg-[#4DA37E]/22 transition-colors"
            >
              Security &amp; Custody
            </a>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-6">
        <Card className="overflow-hidden" id="risk">
          <div className="h-1 w-full bg-gradient-to-r from-[#9E8453] to-[#C2A773]" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="amber" size="md">
                <AlertTriangle className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">Risk Disclosure Notice</h2>
                <p className="text-xs text-stone-500 dark:text-[#98968F]">Leveraged CFDs &amp; Margin Trading</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
              Trading leveraged CFDs across Forex, Metals, Cryptocurrencies, Indices, Energies, and Equities carries a high level of risk and may not be suitable for all investors. Leverage amplifies both gains and losses. Negative Balance Protection ensures your Real trading account balance cannot drop below zero on market gaps.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-stone-700 dark:text-[#D5D2CA]">
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> 60% Margin Call Alert</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> 20% Automated Stop-Out</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> Negative Balance Protection</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" id="privacy">
          <div className="h-1 w-full bg-gradient-to-r from-[#4E6E9A] to-[#6A8AB8]" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="blue" size="md">
                <FileCheck2 className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">Privacy, KYC &amp; AML Policy</h2>
                <p className="text-xs text-stone-500 dark:text-[#98968F]">Identity Verification &amp; Data Protection</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
              Goltree enforces Know Your Customer (KYC) and Anti-Money Laundering (AML) verification prior to enabling external withdrawals and user-to-user transfers. Uploaded identity documents are stored in encrypted private storage and reviewed exclusively by authorized compliance officers.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-stone-700 dark:text-[#D5D2CA]">
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#6A8AB8]" /> Encrypted Document Vault</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#6A8AB8]" /> Strict AML Transaction Monitoring</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" id="security">
          <div className="h-1 w-full bg-gradient-to-r from-[#3B8C6B] to-[#4DA37E]" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="emerald" size="md">
                <Lock className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">Security &amp; Custody</h2>
                <p className="text-xs text-stone-500 dark:text-[#98968F]">Segregated Tier-1 Funds &amp; Account Defense</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
              All passwords are hashed using bcrypt, sessions are authenticated via signed HttpOnly JWT cookies with server-side revocation, and 2-Step Verification (TOTP) is supported across all accounts. Client funds are held in segregated Tier-1 accounts separate from corporate operational capital.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-stone-700 dark:text-[#D5D2CA]">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-[#4DA37E]" /> TOTP 2FA &amp; Anti-Phishing Code</span>
              <span className="inline-flex items-center gap-1.5"><Landmark className="w-3.5 h-3.5 text-[#4DA37E]" /> Tier-1 Segregated Accounts</span>
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F]">
            Have a compliance or security inquiry? Reach our desk at{' '}
            <span className="font-medium text-[#181715] dark:text-[#F1F0EC]">compliance@goltree.com</span> or open a ticket.
          </div>
          <Link href="/pa/support" className="shrink-0">
            <Button variant="primary" size="sm">Contact Support</Button>
          </Link>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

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
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50">
      <PublicHeader />

      <section className="hero-mesh border-b border-slate-200/70 dark:border-slate-800/80">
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
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Legal &amp; Compliance
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                  Transparent risk disclosures, client fund protection, and security standards governing ApexTrade Markets.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <a
              href="#risk"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors"
            >
              Risk Disclosure
            </a>
            <a
              href="#privacy"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
            >
              Privacy, KYC &amp; AML
            </a>
            <a
              href="#security"
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors"
            >
              Security &amp; Custody
            </a>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-6">
        <Card className="overflow-hidden" id="risk">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="amber" size="md">
                <AlertTriangle className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Risk Disclosure Notice</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Leveraged CFDs &amp; Margin Trading</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Trading leveraged CFDs across Forex, Metals, Cryptocurrencies, Indices, Energies, and Equities carries a high level of risk and may not be suitable for all investors. Leverage amplifies both gains and losses. Negative Balance Protection ensures your Real trading account balance cannot drop below zero on market gaps.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-amber-500" /> 60% Margin Call Alert</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-amber-500" /> 20% Automated Stop-Out</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-amber-500" /> Negative Balance Protection</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" id="privacy">
          <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-500" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="blue" size="md">
                <FileCheck2 className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Privacy, KYC &amp; AML Policy</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Identity Verification &amp; Data Protection</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              ApexTrade enforces Know Your Customer (KYC) and Anti-Money Laundering (AML) verification prior to enabling external withdrawals and user-to-user transfers. Uploaded identity documents are stored in encrypted private storage and reviewed exclusively by authorized compliance officers.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-blue-500" /> Encrypted Document Vault</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-blue-500" /> Strict AML Transaction Monitoring</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" id="security">
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3">
              <IconBadge tone="emerald" size="md">
                <Lock className="w-5 h-5" />
              </IconBadge>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Security &amp; Custody</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Segregated Tier-1 Funds &amp; Account Defense</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              All passwords are hashed using bcrypt, sessions are authenticated via signed HttpOnly JWT cookies with server-side revocation, and 2-Step Verification (TOTP) is supported across all accounts. Client funds are held in segregated Tier-1 accounts separate from corporate operational capital.
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> TOTP 2FA &amp; Anti-Phishing Code</span>
              <span className="inline-flex items-center gap-1.5"><Landmark className="w-3.5 h-3.5 text-emerald-500" /> Tier-1 Segregated Accounts</span>
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Have a compliance or security inquiry? Reach our dedicated desk anytime.
          </div>
          <Link href="/pa/support" className="shrink-0">
            <Button variant="primary" size="sm">Contact Support</Button>
          </Link>
        </Card>
      </main>
    </div>
  );
}

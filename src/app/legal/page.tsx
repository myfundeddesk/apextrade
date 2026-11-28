'use client';

import React from 'react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Card } from '@/components/ui/AppleUI';

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">Legal &amp; Compliance</h1>

        <Card className="p-6 space-y-3" id="risk">
          <h2 className="text-lg font-semibold">Risk Disclosure Notice</h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Trading leveraged CFDs across Forex, Metals, Cryptocurrencies, Indices, Energies, and Equities carries a high level of risk and may not be suitable for all investors. Leverage amplifies both gains and losses. Negative Balance Protection ensures your Real trading account balance cannot drop below zero on market gaps.
          </p>
        </Card>

        <Card className="p-6 space-y-3" id="privacy">
          <h2 className="text-lg font-semibold">Privacy, KYC &amp; AML Policy</h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            ApexTrade enforces Know Your Customer (KYC) and Anti-Money Laundering (AML) verification prior to enabling external withdrawals and user-to-user transfers. Uploaded identity documents are stored in encrypted private storage and reviewed exclusively by authorized compliance officers.
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-lg font-semibold">Security &amp; Custody</h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            All passwords are hashed using bcrypt, sessions are authenticated via signed HttpOnly JWT cookies with server-side revocation, and 2-Step Verification (TOTP) is supported across all accounts.
          </p>
        </Card>
      </main>
    </div>
  );
}

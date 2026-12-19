'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Cpu, Globe, Server } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

const VPS_TIERS = [
  {
    name: 'Standard VPS',
    requirement: '$500+ total deposits & 5+ lots / month',
    specs: '2 vCPU · 2 GB RAM · 40 GB NVMe SSD',
    os: 'Windows Server 2022 (MT4 / MT5 pre-installed)',
  },
  {
    name: 'Low-Latency Pro VPS',
    requirement: '$2,500+ total deposits & 25+ lots / month',
    specs: '4 vCPU · 4 GB RAM · 80 GB NVMe SSD',
    os: 'Equinix LD4 / NY4 cross-connect (< 1 ms execution)',
  },
];

export default function VpsBenefitPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Free Trading VPS"
        subtitle="Run Expert Advisors and automated strategies 24/7 with ultra-low latency to Goltree servers."
        actions={
          <Link href="/pa/support">
            <Button>
              Request VPS via Support
              <ArrowUpRight className="w-4 h-4" />
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {VPS_TIERS.map((tier) => (
          <Card key={tier.name} className="p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                <h2 className="text-base font-semibold text-stone-900 dark:text-[#F1F0EC]">{tier.name}</h2>
              </div>
              <Badge tone="green">Complimentary</Badge>
            </div>
            <p className="text-xs font-medium text-stone-700 dark:text-[#D5D2CA]">{tier.requirement}</p>
            <div className="pt-3 border-t border-stone-200/70 dark:border-white/[0.07] space-y-1.5 text-xs text-stone-500 dark:text-[#98968F]">
              <p className="flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>{tier.specs}</span>
              </p>
              <p className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{tier.os}</span>
              </p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-stone-900 dark:text-[#F1F0EC]">How to Apply</h3>
          <p className="text-xs text-stone-500 dark:text-[#98968F] mt-1">
            Open a support ticket under the <span className="font-medium text-stone-900 dark:text-[#F1F0EC]">VPS</span> category with your REAL account number. Provisioning completes within 24 hours.
          </p>
        </div>
        <Link href="/pa/support" className="shrink-0">
          <Button variant="secondary" className="w-full sm:w-auto">
            Open VPS Ticket
            <ArrowUpRight className="w-4 h-4" />
          </Button>
        </Link>
      </Card>
    </div>
  );
}

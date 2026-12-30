'use client';

import React, { useEffect, useState } from 'react';
import { BookOpenCheck, Loader2, Printer } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface LedgerLine {
  id: string;
  date: string;
  refNo: string;
  description: string;
  category: string;
  debitUsd: number;
  creditUsd: number;
  status: string;
  runningBalanceUsd: number;
}

export function PortalLedgerClient({ user }: { user: SessionUser }) {
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<LedgerLine[]>([]);

  useEffect(() => {
    Promise.all([fetch('/api/portal/finance'), fetch('/api/portal/wallet')])
      .then(async ([finRes, walRes]) => {
        const raw: Array<Omit<LedgerLine, 'runningBalanceUsd'>> = [];
        if (finRes.ok) {
          const d = await finRes.json();
          for (const e of d.allEntries || []) {
            const isPayableToPartner = e.direction === 'PAYABLE_TO_AGENCY';
            raw.push({
              id: `led-${e.id}`,
              date: e.createdAt,
              refNo: e.entryNo,
              description: e.description,
              category:
                e.entryType === 'APPLICATION_FEE'
                  ? 'University App Fee'
                  : e.entryType === 'PARTNER_COMMISSION'
                    ? 'Commission'
                    : 'B2B Service Charge',
              debitUsd: isPayableToPartner ? 0 : e.amountUsd,
              creditUsd: isPayableToPartner ? e.amountUsd : 0,
              status: e.status,
            });
            if (!isPayableToPartner && e.status === 'PAID') {
              raw.push({
                id: `paid-${e.id}`,
                date: e.paidAt || e.updatedAt || e.createdAt,
                refNo: `${e.entryNo}-PMT`,
                description: `Payment received — ${e.description}`,
                category: 'Bill Settlement',
                debitUsd: 0,
                creditUsd: e.amountUsd,
                status: 'PAID',
              });
            }
          }
        }
        if (walRes.ok) {
          const d = await walRes.json();
          for (const tx of d.transactions || []) {
            if (tx.txType === 'TOP_UP_CREDIT' && tx.status === 'COMPLETED') {
              raw.push({
                id: `top-${tx.id}`,
                date: tx.createdAt,
                refNo: tx.txNo,
                description: tx.description,
                category: 'Wallet Top-Up',
                debitUsd: 0,
                creditUsd: Math.abs(tx.amountUsd),
                status: 'COMPLETED',
              });
            }
          }
        }

        // Sort oldest -> newest to compute accurate running balance, then reverse for display
        raw.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let balance = 0;
        const computed: LedgerLine[] = raw.map((item) => {
          balance = Number((balance + item.creditUsd - item.debitUsd).toFixed(2));
          return { ...item, runningBalanceUsd: balance };
        });
        setLines(computed.reverse());
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Ledger</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              Chronological running statement of every bill, payment, wallet credit, and commission
              in USD.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outline py-2 text-xs print:hidden"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>

        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading ledger...
            </div>
          ) : lines.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">No ledger entries yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-ink-soft">
                Every student bill, wallet top-up, and settlement posts here automatically with a
                running USD balance.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Billed (USD)</th>
                    <th className="px-4 py-3 text-right">Credited (USD)</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {lines.map((l) => (
                    <tr key={l.id} className="hover:bg-surface-subtle/60">
                      <td className="whitespace-nowrap px-5 py-3.5 text-ink-mute ap-num">
                        {new Date(l.date).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-ink">
                        {l.refNo}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-ink-soft">{l.category}</td>
                      <td className="px-4 py-3.5 text-ink">{l.description}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-amberx-600 ap-num">
                        {l.debitUsd > 0 ? `-${formatUsd(l.debitUsd, false)}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-jade-700 ap-num">
                        {l.creditUsd > 0 ? `+${formatUsd(l.creditUsd, false)}` : '—'}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-3.5 text-right font-extrabold ap-num ${
                          l.runningBalanceUsd < 0 ? 'text-clay-600' : 'text-ink'
                        }`}
                      >
                        {l.runningBalanceUsd < 0
                          ? `-$${Math.abs(Math.round(l.runningBalanceUsd)).toLocaleString()}`
                          : `$${Math.round(l.runningBalanceUsd).toLocaleString()}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}

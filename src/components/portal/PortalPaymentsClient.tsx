'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, CreditCard, Loader2, ReceiptText } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface PaymentEvent {
  id: string;
  refNo: string;
  kind: 'BILL_PAID' | 'WALLET_TOPUP';
  description: string;
  method: string;
  amountLabel: string;
  amountUsd: number;
  status: string;
  date: string;
}

export function PortalPaymentsClient({ user }: { user: SessionUser }) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PaymentEvent[]>([]);

  useEffect(() => {
    Promise.all([fetch('/api/portal/finance'), fetch('/api/portal/wallet')])
      .then(async ([finRes, walRes]) => {
        const list: PaymentEvent[] = [];
        if (finRes.ok) {
          const d = await finRes.json();
          for (const item of d.serviceItems || []) {
            if (item.status === 'PAID') {
              list.push({
                id: `bill-${item.id}`,
                refNo: item.entryNo,
                kind: 'BILL_PAID',
                description: item.description,
                method: item.paymentMethod || 'Wallet / Wire',
                amountLabel:
                  item.currencyCode === 'CNY'
                    ? `CNY ${Math.round(item.amount).toLocaleString()} (${formatUsd(item.amountUsd)})`
                    : formatUsd(item.amountUsd),
                amountUsd: item.amountUsd,
                status: 'Verified',
                date: item.paidAt || item.updatedAt || item.createdAt,
              });
            }
          }
        }
        if (walRes.ok) {
          const d = await walRes.json();
          for (const tx of d.transactions || []) {
            if (tx.txType === 'TOP_UP_CREDIT' || tx.txType === 'TOP_UP_REQUEST') {
              list.push({
                id: `wal-${tx.id}`,
                refNo: tx.txNo,
                kind: 'WALLET_TOPUP',
                description: tx.description,
                method: tx.paymentMethod || 'Wire',
                amountLabel: formatUsd(tx.amountUsd),
                amountUsd: tx.amountUsd,
                status: tx.status === 'COMPLETED' ? 'Credited' : tx.status,
                date: tx.createdAt,
              });
            }
          }
        }
        list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setRows(list);
      })
      .finally(() => setLoading(false));
  }, []);

  const verifiedTotal = Math.round(
    rows.filter((r) => r.status === 'Verified' || r.status === 'Credited').reduce((s, r) => s + r.amountUsd, 0)
  );

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Payments</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              Verified remittances sent to EduExpress International for university fees, B2B service
              charges, and wallet top-ups.
            </p>
          </div>
          <Link href="/portal/bills" className="btn-primary py-2 text-xs">
            <ReceiptText className="h-3.5 w-3.5" /> Pay for a student
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="ap-stat ap-hue-jade p-5">
            <div className="text-xs font-semibold text-ink-soft">Total verified payments</div>
            <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
              {formatUsd(verifiedTotal)}
            </div>
            <div className="mt-1 text-xs text-ink-mute">Across bills and wallet credits</div>
          </div>
          <div className="ap-stat ap-hue-petrol p-5">
            <div className="text-xs font-semibold text-ink-soft">Receipts recorded</div>
            <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
              {rows.length}
            </div>
            <div className="mt-1 text-xs text-ink-mute">All synced to your chronological ledger</div>
          </div>
        </div>

        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading payments...
            </div>
          ) : rows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <CreditCard className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">No payments yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-ink-soft">
                Once you top up your USD wallet or settle a student&apos;s bill, each verified
                receipt is recorded here.
              </p>
              <Link href="/portal/bills" className="btn-outline mt-4 py-2 text-xs">
                Go to Bills
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-subtle/60">
                      <td className="whitespace-nowrap px-5 py-3.5 text-ink-mute ap-num">
                        {new Date(r.date).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-ink">{r.refNo}</td>
                      <td className="px-4 py-3.5 text-ink">{r.description}</td>
                      <td className="px-4 py-3.5 text-ink-soft">{r.method}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold text-ink ap-num">
                        {r.amountLabel}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-jade-100 px-2.5 py-0.5 text-[11px] font-semibold text-jade-700">
                          <CheckCircle2 className="h-3 w-3" /> {r.status}
                        </span>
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

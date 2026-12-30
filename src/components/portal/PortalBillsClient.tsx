'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Loader2,
  ReceiptText,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface BillRow {
  id: string;
  entryNo: string;
  entryType: string;
  direction: string;
  description: string;
  currencyCode: string;
  amount: number;
  amountUsd: number;
  status: string;
  billingTrigger: string | null;
  paymentMethod: string | null;
  referenceNote: string | null;
  receiptUrl: string | null;
  paidAt: string | null;
  createdAt: string;
  agency: { name: string; code: string };
  application: {
    id: string;
    applicationNo: string;
    status: string;
    programNameSnapshot: string;
    university: { name: string };
    student: { firstName: string; lastName: string };
  } | null;
}

type BillTab = 'open' | 'app_fees' | 'service_charges' | 'paid';

export function PortalBillsClient({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<BillTab>('open');
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BillRow[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [summary, setSummary] = useState({
    servicePendingUsd: 0,
    servicePaidUsd: 0,
    appFeePendingCny: 0,
    b2bChargePendingUsd: 0,
  });

  const [payingId, setPayingId] = useState<string | null>(null);
  const [remitId, setRemitId] = useState<string | null>(null);
  const [remitMethod, setRemitMethod] = useState<'SWIFT' | 'WISE' | 'SEPA' | 'BANK_TRANSFER'>('SWIFT');
  const [remitRef, setRemitRef] = useState('');
  const [remitUrl, setRemitUrl] = useState('');
  const [remitSaving, setRemitSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [finRes, walRes] = await Promise.all([
        fetch('/api/portal/finance'),
        fetch('/api/portal/wallet'),
      ]);
      if (finRes.ok) {
        const d = await finRes.json();
        setItems(d.serviceItems || []);
        if (d.summary) setSummary(d.summary);
      }
      if (walRes.ok) {
        const d = await walRes.json();
        setWalletBalance(d.walletBalanceUsd || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const payFromWallet = async (entryId: string) => {
    setFeedback(null);
    setPayingId(entryId);
    try {
      const res = await fetch('/api/portal/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PAY_LEDGER', ledgerEntryId: entryId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not settle bill from wallet.' });
        return;
      }
      setFeedback({ tone: 'ok', text: 'Bill paid instantly from your Partner USD Wallet.' });
      await load();
    } finally {
      setPayingId(null);
    }
  };

  const submitRemittance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remitId) return;
    setFeedback(null);
    setRemitSaving(true);
    try {
      const res = await fetch(`/api/portal/bills/${remitId}/remit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod: remitMethod,
          referenceNote: remitRef,
          receiptUrl: remitUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not submit transfer proof.' });
        return;
      }
      setRemitId(null);
      setRemitRef('');
      setRemitUrl('');
      setFeedback({
        tone: 'ok',
        text: 'Transfer proof submitted. Accounts desk will verify and mark Paid within 24h.',
      });
      await load();
    } finally {
      setRemitSaving(false);
    }
  };

  const openItems = items.filter((i) => ['PENDING', 'INVOICED'].includes(i.status));
  const paidItems = items.filter((i) => i.status === 'PAID');

  const visibleItems =
    tab === 'paid'
      ? paidItems
      : tab === 'app_fees'
        ? openItems.filter((i) => i.entryType === 'APPLICATION_FEE')
        : tab === 'service_charges'
          ? openItems.filter((i) => i.entryType !== 'APPLICATION_FEE')
          : openItems;

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Bills</h1>
            <p className="mt-0.5 max-w-2xl text-sm text-ink-soft">
              A student&apos;s official university application fee (CNY) stands here at once.
              EduExpress wholesale B2B service charges (USD) only fall due at their written
              milestone.
            </p>
          </div>
          <Link href="/portal/wallet" className="btn-outline py-2 text-xs">
            <Wallet className="h-3.5 w-3.5" /> Top up USD wallet
          </Link>
        </div>

        {/* 3 Tinted Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="ap-stat ap-hue-petrol p-5">
            <div className="text-xs font-semibold text-ink-soft">
              Bucket 1 · Open university app fees
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
              {summary.appFeePendingCny > 0
                ? `CNY ${summary.appFeePendingCny.toLocaleString()}`
                : 'Nothing due'}
            </div>
            <div className="mt-1 text-xs text-ink-mute">
              Official pass-through portal fees
            </div>
          </div>

          <div className="ap-stat ap-hue-amber p-5">
            <div className="text-xs font-semibold text-ink-soft">
              Bucket 2 · Open B2B service charges
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
              {summary.b2bChargePendingUsd > 0
                ? formatUsd(summary.b2bChargePendingUsd)
                : 'Nothing due'}
            </div>
            <div className="mt-1 text-xs text-ink-mute">
              Billed strictly at written milestones
            </div>
          </div>

          <Link href="/portal/wallet" className="ap-stat ap-hue-jade block p-5">
            <div className="text-xs font-semibold text-ink-soft">Partner USD wallet</div>
            <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
              {formatUsd(walletBalance)}
            </div>
            <div className="mt-1 text-xs text-jade-700">
              1-click settlement for open bills →
            </div>
          </Link>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.tone === 'ok'
                ? 'border-jade-600/30 bg-jade-50 text-jade-700'
                : 'border-clay-600/30 bg-clay-50 text-clay-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback.text}
            </span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Filter Pills */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-rule bg-white p-1.5">
          {(
            [
              { key: 'open', label: 'All open bills', count: openItems.length },
              {
                key: 'app_fees',
                label: 'University app fees (CNY)',
                count: openItems.filter((i) => i.entryType === 'APPLICATION_FEE').length,
              },
              {
                key: 'service_charges',
                label: 'B2B service charges (USD)',
                count: openItems.filter((i) => i.entryType !== 'APPLICATION_FEE').length,
              },
              { key: 'paid', label: 'Paid', count: paidItems.length },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? 'bg-brand-700 text-white'
                  : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ap-num ${
                  tab === t.key ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-mute'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* Bills List */}
        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading bills...
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <ReceiptText className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">
                {tab === 'paid' ? 'No settled bills yet' : 'Nothing payable here'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-ink-soft">
                When you submit an application, its official CNY university fee and milestone-based
                USD B2B service charge appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {visibleItems.map((b) => {
                const isAppFee = b.entryType === 'APPLICATION_FEE';
                const isPaid = b.status === 'PAID';
                const isRemitting = remitId === b.id;

                return (
                  <div key={b.id} className="space-y-3 px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink">{b.entryNo}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                              isAppFee
                                ? 'bg-brand-50 text-brand-800 border border-brand-200'
                                : 'bg-amberx-50 text-amberx-600 border border-amberx-500/20'
                            }`}
                          >
                            {isAppFee ? 'Official CNY Pass-Through' : 'EduExpress B2B Service Charge'}
                          </span>
                          {b.billingTrigger && (
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium text-ink-soft">
                              {b.billingTrigger}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                              isPaid
                                ? 'bg-jade-100 text-jade-700'
                                : b.status === 'INVOICED'
                                  ? 'bg-marigold-100 text-marigold-700'
                                  : 'bg-surface-muted text-ink-soft'
                            }`}
                          >
                            {isPaid ? 'Paid' : b.status === 'INVOICED' ? 'Due / Verifying' : 'Scheduled'}
                          </span>
                        </div>

                        <div className="mt-1 text-sm font-semibold text-ink">{b.description}</div>
                        <div className="mt-0.5 text-xs text-ink-mute">
                          {b.application && (
                            <>
                              <Link
                                href={`/portal/applications/${b.application.id}`}
                                className="font-semibold text-brand-700 hover:underline"
                              >
                                {b.application.applicationNo}
                              </Link>{' '}
                              · {b.application.student.firstName} {b.application.student.lastName} ·{' '}
                            </>
                          )}
                          {b.referenceNote || 'Written ClearCost schedule'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-right">
                          <div className="font-display text-base font-extrabold text-ink ap-num">
                            {b.currencyCode === 'CNY'
                              ? `CNY ${Math.round(b.amount).toLocaleString()}`
                              : formatUsd(b.amountUsd)}
                          </div>
                          {b.currencyCode === 'CNY' && (
                            <div className="text-[11px] text-ink-mute ap-num">
                              Wallet equiv: {formatUsd(b.amountUsd)}
                            </div>
                          )}
                        </div>

                        {!isPaid && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={payingId === b.id}
                              onClick={() => void payFromWallet(b.id)}
                              className="btn-primary px-3 py-1.5 text-xs"
                            >
                              {payingId === b.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Wallet className="h-3.5 w-3.5" />
                              )}
                              <span>Pay from wallet</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemitId(isRemitting ? null : b.id)}
                              className="btn-outline px-3 py-1.5 text-xs"
                            >
                              Transfer slip
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {isRemitting && (
                      <form
                        onSubmit={submitRemittance}
                        className="grid gap-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:grid-cols-4"
                      >
                        <div>
                          <label className="label-text">Method</label>
                          <select
                            value={remitMethod}
                            onChange={(e) =>
                              setRemitMethod(
                                e.target.value as 'SWIFT' | 'WISE' | 'SEPA' | 'BANK_TRANSFER'
                              )
                            }
                            className="input-field py-2 text-xs"
                          >
                            <option value="SWIFT">SWIFT Wire</option>
                            <option value="WISE">Wise</option>
                            <option value="SEPA">SEPA</option>
                            <option value="BANK_TRANSFER">Direct Bank Transfer</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label-text">Transfer reference / UTR *</label>
                          <input
                            type="text"
                            required
                            value={remitRef}
                            onChange={(e) => setRemitRef(e.target.value)}
                            placeholder="Wire ref, Wise ID, or receipt number"
                            className="input-field py-2 text-xs"
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <button
                            type="submit"
                            disabled={remitSaving}
                            className="btn-primary w-full py-2 text-xs"
                          >
                            {remitSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <>
                                <Send className="h-3.5 w-3.5" /> Submit proof
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Wallet,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface WalletTx {
  id: string;
  txNo: string;
  txType: string;
  amountUsd: number;
  balanceAfter: number;
  status: string;
  paymentMethod: string | null;
  referenceCode: string | null;
  description: string;
  createdAt: string;
  agency: { code: string; name: string };
}

export function PortalWalletClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [hasBankAccount, setHasBankAccount] = useState(false);

  const [showTopup, setShowTopup] = useState(false);
  const [amount, setAmount] = useState('500');
  const [method, setMethod] = useState('SWIFT');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [walRes, payRes] = await Promise.all([
        fetch('/api/portal/wallet'),
        fetch('/api/portal/payout-settings'),
      ]);
      if (walRes.ok) {
        const d = await walRes.json();
        setBalance(d.walletBalanceUsd || 0);
        setTxs(d.transactions || []);
      }
      if (payRes.ok) {
        const d = await payRes.json();
        setHasBankAccount(Boolean(d.agency?.bankAccountNumber));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/portal/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TOP_UP_REQUEST',
          amountUsd: Number(amount),
          paymentMethod: method,
          referenceCode: reference || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not submit top-up request.' });
        return;
      }
      setShowTopup(false);
      setReference('');
      setFeedback({
        tone: 'ok',
        text: `Top-up request ${data.transaction.txNo} submitted. Balance updates once EduExpress verifies the transfer.`,
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const reviewTopup = async (transactionId: string, action: 'APPROVE_TOP_UP' | 'REJECT_TOP_UP') => {
    const res = await fetch('/api/portal/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, transactionId }),
    });
    if (res.ok) {
      setFeedback({
        tone: 'ok',
        text: action === 'APPROVE_TOP_UP' ? 'Wallet top-up credited.' : 'Top-up request rejected.',
      });
      await load();
    }
  };

  const pendingTopupUsd = Math.round(
    txs
      .filter((t) => t.txType === 'TOP_UP_REQUEST' && t.status === 'PENDING')
      .reduce((s, t) => s + t.amountUsd, 0)
  );

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Wallet</h1>
            <p className="mt-0.5 max-w-2xl text-sm text-ink-soft">
              Prepaid USD partner wallet. Top up once via SWIFT, Wise, or SEPA to pay Chinese
              university application fees (CNY 400–800) and triggered B2B service charges in 1
              click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowTopup((v) => !v)}
            className="btn-primary py-2 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4" /> Top up USD wallet
          </button>
        </div>

        {/* Payout Account Setup Notice */}
        {!hasBankAccount && !isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-brand-700" /> Add a bank or Wise account so you
              can receive refunds or commission withdrawals anytime.
            </span>
            <Link
              href="/portal/profile#payout"
              className="font-bold text-brand-700 hover:underline"
            >
              Add an account →
            </Link>
          </div>
        )}

        {/* 3 GAConnt-Style Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="ap-stat ap-hue-jade p-5">
            <div className="text-xs font-semibold text-ink-soft">Available balance</div>
            <div className="mt-2 font-display text-3xl font-extrabold text-ink ap-num">
              ${balance.toFixed(2)}
              <span className="ml-1 text-sm font-semibold text-ink-mute">USD</span>
            </div>
            <div className="mt-1 text-xs text-jade-700">
              Ready for instant CNY app fees &amp; bills
            </div>
          </div>

          <div className="ap-stat ap-hue-amber p-5">
            <div className="text-xs font-semibold text-ink-soft">Pending verification</div>
            <div className="mt-2 font-display text-3xl font-extrabold text-ink ap-num">
              {formatUsd(pendingTopupUsd, false)}
              <span className="ml-1 text-sm font-semibold text-ink-mute">USD</span>
            </div>
            <div className="mt-1 text-xs text-ink-mute">
              Top-up wires under review by accounts desk
            </div>
          </div>

          <div className="ap-card flex flex-col justify-between p-5">
            <div>
              <div className="text-xs font-semibold text-ink-soft">Payout &amp; refund account</div>
              <div className="mt-2 text-sm font-bold text-ink">
                {hasBankAccount ? 'Verified bank account on file' : 'No payout account added yet'}
              </div>
            </div>
            <Link
              href="/portal/profile#payout"
              className="mt-3 inline-flex items-center text-xs font-semibold text-brand-700 hover:underline"
            >
              {hasBankAccount ? 'Manage bank details →' : '+ Add payout account →'}
            </Link>
          </div>
        </div>

        {/* Inline Top-Up Form */}
        {showTopup && (
          <form onSubmit={handleTopup} className="ap-card border-brand-200 bg-brand-50/35 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink">
                Request USD wallet top-up
              </h2>
              <button
                type="button"
                onClick={() => setShowTopup(false)}
                className="text-ink-mute hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-ink-soft">
              Enter the USD amount you wired via SWIFT, SEPA, or Wise along with your reference
              number.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div>
                <label className="label-text">Amount (USD) *</label>
                <input
                  type="number"
                  min={50}
                  max={100000}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="input-field ap-num"
                />
              </div>
              <div>
                <label className="label-text">Transfer rail *</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="input-field"
                >
                  <option value="SWIFT">SWIFT Wire</option>
                  <option value="WISE">Wise</option>
                  <option value="SEPA">SEPA</option>
                  <option value="BANK_TRANSFER">Direct Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="label-text">Wire / UTR reference</label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. WISE-982341"
                  className="input-field"
                />
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit top-up'}
                </button>
              </div>
            </div>
          </form>
        )}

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
            <button type="button" onClick={() => setFeedback(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Wallet Ledger */}
        <div className="ap-card overflow-hidden">
          <div className="border-b border-rule px-5 py-4">
            <h2 className="font-display text-base font-bold text-ink">Wallet ledger</h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading wallet ledger...
            </div>
          ) : txs.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-jade-50 text-jade-700">
                <Wallet className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">No wallet movements yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-ink-soft">
                Top up once in USD to settle CNY 400–800 university portal fees instantly without
                paying repeated international wire charges.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {txs.map((tx) => {
                const isCredit = tx.amountUsd >= 0;
                return (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isCredit ? 'bg-jade-50 text-jade-700' : 'bg-amberx-50 text-amberx-600'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink">{tx.txNo}</span>
                          <span className="text-xs font-semibold text-ink">{tx.description}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-mute">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                          {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                          {tx.referenceCode ? ` · Ref: ${tx.referenceCode}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div
                          className={`font-display text-sm font-extrabold ap-num ${
                            isCredit ? 'text-jade-700' : 'text-ink'
                          }`}
                        >
                          {isCredit ? '+' : '-'}${Math.abs(tx.amountUsd).toFixed(2)} USD
                        </div>
                        <div className="text-[11px] text-ink-mute ap-num">
                          {tx.status} · Bal ${tx.balanceAfter.toFixed(2)}
                        </div>
                      </div>

                      {isAdmin && tx.status === 'PENDING' && tx.txType === 'TOP_UP_REQUEST' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void reviewTopup(tx.id, 'APPROVE_TOP_UP')}
                            className="inline-flex items-center gap-1 rounded-lg bg-jade-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-jade-700"
                          >
                            <Check className="h-3 w-3" /> Credit
                          </button>
                          <button
                            type="button"
                            onClick={() => void reviewTopup(tx.id, 'REJECT_TOP_UP')}
                            className="rounded-lg border border-rule bg-white px-2.5 py-1.5 text-xs font-semibold text-clay-600 hover:bg-clay-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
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

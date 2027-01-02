'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building,
  CheckCircle2,
  Download,
  HandCoins,
  Plus,
  Printer,
  ReceiptText,
  Table2,
  Wallet,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface LedgerRow {
  id: string;
  entryNo: string;
  entryType: string;
  direction: string;
  description: string;
  amountUsd: number;
  status: string;
  referenceNote: string | null;
  createdAt: string;
  agency: { name: string; code: string };
  application: { id: string; applicationNo: string; status: string } | null;
}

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

interface ClaimRow {
  id: string;
  claimCode: string;
  totalAmountUsd: number;
  status: string;
  bankSnapshot: string;
  agencyNote: string | null;
  opsReviewNote: string | null;
  transferRef: string | null;
  submittedAt: string;
  agency: { code: string; name: string };
  items: Array<{
    id: string;
    amountUsd: number;
    application: {
      id: string;
      applicationNo: string;
      programNameSnapshot: string;
      student: { firstName: string; lastName: string };
      university: { name: string };
    };
  }>;
}

interface EligibleApp {
  id: string;
  applicationNo: string;
  programNameSnapshot: string;
  commissionUsd: number | null;
  status: string;
  student: { firstName: string; lastName: string };
  university: { name: string };
}

interface MatrixCommissionRow {
  id: string;
  name: string;
  city: string;
  destination: { name: string; currencyCode: string };
  commercialModel: string;
  commissionBasis: string | null;
  commissionAoaNote: string | null;
  commissionCoaNote: string | null;
  commissionClawbackNote: string | null;
  isIncreasedCommission: boolean;
  updatedAt: string;
}

const CLAIM_STATUSES = [
  'ALL',
  'SUBMITTED',
  'PROCESSING',
  'NEED_MORE_INFO',
  'APPROVED',
  'TRANSFERRED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export function PortalFinanceClient({
  user,
  initialTab,
}: {
  user: SessionUser;
  initialTab?: string;
}) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const validInitialTab =
    initialTab === 'fees' ||
    initialTab === 'wallet' ||
    initialTab === 'structure' ||
    initialTab === 'claims' ||
    initialTab === 'payout'
      ? initialTab
      : 'fees';
  const [tab, setTab] = useState<'fees' | 'wallet' | 'structure' | 'claims' | 'payout'>(validInitialTab);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Ledger state
  const [summary, setSummary] = useState({
    servicePendingUsd: 0,
    servicePaidUsd: 0,
    commissionForecastUsd: 0,
    commissionApprovedUsd: 0,
    commissionPaidUsd: 0,
  });
  const [serviceItems, setServiceItems] = useState<LedgerRow[]>([]);
  const [commissionItems, setCommissionItems] = useState<LedgerRow[]>([]);

  // Wallet state
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletTxs, setWalletTxs] = useState<WalletTx[]>([]);
  const [topupAmount, setTopupAmount] = useState('500');
  const [topupMethod, setTopupMethod] = useState('SEPA');
  const [topupRef, setTopupRef] = useState('');

  // Commission Claims state
  const [bankReady, setBankReady] = useState(false);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [claimStatusFilter, setClaimStatusFilter] = useState<string>('ALL');
  const [eligibleApps, setEligibleApps] = useState<EligibleApp[]>([]);
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>([]);
  const [claimNote, setClaimNote] = useState('');

  // Commission Structure Matrix state
  const [structureRows, setStructureRows] = useState<MatrixCommissionRow[]>([]);
  const [onlyCommissionable, setOnlyCommissionable] = useState(true);

  // Payout Settings state
  const [payoutMethod, setPayoutMethod] = useState<'SEPA' | 'SWIFT' | 'WISE'>('SEPA');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [ibanOrIfsc, setIbanOrIfsc] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [finRes, walRes, clmRes, matRes, payRes] = await Promise.all([
        fetch('/api/portal/finance'),
        fetch('/api/portal/wallet'),
        fetch('/api/portal/commission-claims'),
        fetch(
          `/api/portal/university-matrix${onlyCommissionable ? '?commercialModel=COMMISSIONABLE' : ''}`
        ),
        fetch('/api/portal/payout-settings'),
      ]);

      if (finRes.ok) {
        const d = await finRes.json();
        setSummary(d.summary);
        setServiceItems(d.serviceItems || []);
        setCommissionItems(d.commissionItems || []);
      }
      if (walRes.ok) {
        const d = await walRes.json();
        setWalletBalance(d.walletBalanceUsd || 0);
        setWalletTxs(d.transactions || []);
      }
      if (clmRes.ok) {
        const d = await clmRes.json();
        setBankReady(Boolean(d.bankReady));
        setClaims(d.claims || []);
        setEligibleApps(d.eligibleApplications || []);
      }
      if (matRes.ok) {
        const d = await matRes.json();
        setStructureRows(d.universities || []);
      }
      if (payRes.ok) {
        const d = await payRes.json();
        if (d.agency) {
          setPayoutMethod((d.agency.payoutMethod as 'SEPA' | 'SWIFT' | 'WISE') || 'SEPA');
          setBankAccountName(d.agency.bankAccountName || '');
          setBankAccountNumber(d.agency.bankAccountNumber || '');
          setBankName(d.agency.bankName || '');
          setBankBranch(d.agency.bankBranch || '');
          setSwiftCode(d.agency.swiftCode || '');
          setIbanOrIfsc(d.agency.ibanOrIfsc || '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [onlyCommissionable]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const payFromWallet = async (ledgerEntryId: string) => {
    setFeedback('');
    const res = await fetch('/api/portal/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PAY_LEDGER', ledgerEntryId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Wallet payment failed');
      return;
    }
    setFeedback('Invoice paid instantly from your USD Partner Wallet.');
    await loadAll();
  };

  const requestTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'TOP_UP_REQUEST',
        amountUsd: Number(topupAmount),
        paymentMethod: topupMethod,
        referenceCode: topupRef,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Top-up request failed');
      return;
    }
    setTopupRef('');
    setFeedback('Wallet top-up request submitted. Ops will credit your balance once verified.');
    await loadAll();
  };

  const approveTopUp = async (transactionId: string, action: 'APPROVE_TOP_UP' | 'REJECT_TOP_UP') => {
    await fetch('/api/portal/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, transactionId }),
    });
    await loadAll();
  };

  const submitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/commission-claims', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applicationIds: selectedAppIds, agencyNote: claimNote }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Could not submit claim');
      return;
    }
    setSelectedAppIds([]);
    setClaimNote('');
    setFeedback(`Commission Claim ${data.claim.claimCode} submitted for review.`);
    await loadAll();
  };

  const updateClaimStatus = async (claimId: string, status: string) => {
    await fetch(`/api/portal/commission-claims/${claimId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const savePayoutSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/payout-settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payoutMethod,
        bankAccountName,
        bankAccountNumber,
        bankName,
        bankBranch,
        swiftCode,
        ibanOrIfsc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Could not save bank details');
      return;
    }
    setFeedback('Verified payout bank settings saved.');
    await loadAll();
  };

  const filteredClaims =
    claimStatusFilter === 'ALL'
      ? claims
      : claims.filter((c) => c.status === claimStatusFilter);

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              Finance, Partner Wallet &amp; Commission Claims
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              China wholesale processing &amp; application fee invoices, pre-funded USD wallet,
              multi-destination commission schedule, and 8-stage commission claims.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a href="/api/portal/export?type=finance" className="btn-outline py-2 text-xs">
              <Download className="h-3.5 w-3.5" /> Export Ledger CSV
            </a>
            <button type="button" onClick={() => window.print()} className="btn-navy py-2 text-xs">
              <Printer className="h-3.5 w-3.5" /> Print Statement
            </button>
          </div>
        </div>

        {feedback && (
          <div className="rounded-xl border border-brand-300 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-900">
            {feedback}
          </div>
        )}

        {/* Top KPI Strip */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="card border-brand-300 bg-brand-50/50 p-4">
            <div className="text-[10px] font-bold uppercase text-brand-700">Partner Wallet</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-brand-950">
              {formatUsd(walletBalance)}
            </div>
            <div className="text-[11px] text-ink-mute">Available USD credit</div>
          </div>
          <div className="card p-4">
            <div className="text-[10px] font-bold uppercase text-ink-mute">Service Invoices Due</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-brand-950">
              {formatUsd(summary.servicePendingUsd)}
            </div>
            <div className="text-[11px] text-ink-mute">Settled: {formatUsd(summary.servicePaidUsd)}</div>
          </div>
          <div className="card border-jade-600/25 bg-jade-50/30 p-4">
            <div className="text-[10px] font-bold uppercase text-jade-700">Commission Forecast</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-jade-700">
              {formatUsd(summary.commissionForecastUsd)}
            </div>
            <div className="text-[11px] text-ink-mute">Offer / active pipeline</div>
          </div>
          <div className="card border-jade-600/35 bg-jade-50/50 p-4">
            <div className="text-[10px] font-bold uppercase text-jade-700">Approved for Claim</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-jade-700">
              {formatUsd(summary.commissionApprovedUsd)}
            </div>
            <div className="text-[11px] text-ink-mute">Enrolled &amp; verified</div>
          </div>
          <div className="card p-4">
            <div className="text-[10px] font-bold uppercase text-ink-mute">Commissions Paid</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-brand-950">
              {formatUsd(summary.commissionPaidUsd)}
            </div>
            <div className="text-[11px] text-ink-mute">SEPA / SWIFT / Wise</div>
          </div>
        </div>

        {/* 5 Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-rule bg-white p-1.5 print:hidden">
          {[
            { id: 'fees', label: `App & Service Fees (${serviceItems.length})`, icon: ReceiptText },
            { id: 'wallet', label: `Partner Wallet (${formatUsd(walletBalance)})`, icon: Wallet },
            { id: 'structure', label: 'Commission Structure', icon: Table2 },
            { id: 'claims', label: `Commission Claims (${claims.length})`, icon: HandCoins },
            { id: 'payout', label: 'Payout Settings', icon: Building },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  tab === t.id ? 'bg-brand-700 text-white' : 'text-ink-soft hover:bg-surface-subtle'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="card p-10 text-center text-xs text-ink-mute">Loading finance suite...</div>
        ) : tab === 'fees' ? (
          /* TAB 1: Application & Service Fees + Instant Wallet Settlement */
          <div className="card overflow-hidden">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="font-display text-base font-bold text-ink">
                China Application &amp; Wholesale B2B Service Fee Invoices
              </h2>
              <p className="text-xs text-ink-soft">
                Settle open invoices instantly from your pre-funded Partner USD Wallet or wire per
                invoice.
              </p>
            </div>
            {serviceItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-soft">No service invoices yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Invoice Ref</th>
                      <th className="px-4 py-3 font-semibold">Application &amp; Description</th>
                      <th className="px-4 py-3 font-semibold">Amount (USD)</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {serviceItems.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-[11px] font-bold text-brand-700">
                          {r.entryNo}
                          <div className="font-sans text-[10px] font-normal text-ink-mute">
                            {new Date(r.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{r.description}</div>
                          {r.application && (
                            <Link
                              href={`/portal/applications/${r.application.id}`}
                              className="text-[11px] font-semibold text-brand-700 hover:underline"
                            >
                              {r.application.applicationNo}
                            </Link>
                          )}
                          {r.referenceNote && (
                            <div className="text-[11px] text-ink-mute">{r.referenceNote}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-display text-sm font-extrabold text-ink">
                          {formatUsd(r.amountUsd)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold uppercase">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {r.status !== 'PAID' && r.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              onClick={() => void payFromWallet(r.id)}
                              className="rounded-md bg-jade-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-jade-700"
                            >
                              Pay via Wallet
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-jade-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : tab === 'wallet' ? (
          /* TAB 2: Pre-Funded Agency USD Wallet (CourseFinder.ai style) */
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={requestTopUp} className="card space-y-4 p-5 lg:col-span-4">
              <h2 className="font-display text-base font-bold text-ink">
                Add Funds to Partner Wallet
              </h2>
              <p className="text-xs text-ink-soft">
                Pre-fund your USD wallet via SEPA, SWIFT, or Wise so counselors can settle Chinese
                university application fees instantly without bank wire delays per student.
              </p>
              <div>
                <label className="label-text">Top-Up Amount (USD) *</label>
                <input
                  type="number"
                  min={50}
                  required
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Transfer Method</label>
                <select
                  value={topupMethod}
                  onChange={(e) => setTopupMethod(e.target.value)}
                  className="input-field"
                >
                  <option value="SEPA">SEPA Bank Transfer</option>
                  <option value="SWIFT">International SWIFT Wire</option>
                  <option value="WISE">Wise Business</option>
                </select>
              </div>
              <div>
                <label className="label-text">Transfer / Receipt Reference</label>
                <input
                  value={topupRef}
                  onChange={(e) => setTopupRef(e.target.value)}
                  placeholder="e.g. WISE-98765432"
                  className="input-field"
                />
              </div>
              <button type="submit" className="btn-primary w-full py-2.5 text-xs">
                <Plus className="h-4 w-4" /> Submit Top-Up Request
              </button>
            </form>

            <div className="card overflow-hidden lg:col-span-8">
              <div className="border-b border-rule px-5 py-4">
                <h2 className="font-display text-base font-bold text-ink">
                  Wallet Transaction History
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Trans. ID</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Balance</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      {isAdmin && <th className="px-4 py-3 text-right font-semibold">Ops</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {walletTxs.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-4 py-3 font-mono text-[11px] font-bold text-brand-700">
                          {tx.txNo}
                          <div className="font-sans text-[10px] font-normal text-ink-mute">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{tx.description}</div>
                          <div className="text-[10px] text-ink-mute">
                            {tx.paymentMethod} {tx.referenceCode ? `· ${tx.referenceCode}` : ''}
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3 font-bold ${
                            tx.amountUsd >= 0 ? 'text-jade-700' : 'text-red-700'
                          }`}
                        >
                          {tx.amountUsd >= 0 ? '+' : ''}
                          {formatUsd(tx.amountUsd)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink">
                          {formatUsd(tx.balanceAfter)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                            {tx.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            {tx.status === 'PENDING' && (
                              <div className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => void approveTopUp(tx.id, 'APPROVE_TOP_UP')}
                                  className="rounded bg-jade-600 px-2 py-1 text-[10px] font-bold text-white"
                                >
                                  Credit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void approveTopUp(tx.id, 'REJECT_TOP_UP')}
                                  className="rounded border border-red-200 px-2 py-1 text-[10px] font-bold text-red-700"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : tab === 'structure' ? (
          /* TAB 3: Commission Structure Matrix (CourseFinder.ai style) */
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Partner Commission Structure &amp; Commercial Terms
                </h2>
                <p className="text-xs text-ink-soft">
                  Transparent Gross/Net/Fixed schedule, AoA &amp; CoA policy, and clawback remarks.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-soft">
                  <input
                    type="checkbox"
                    checked={onlyCommissionable}
                    onChange={(e) => setOnlyCommissionable(e.target.checked)}
                    className="h-4 w-4 rounded border-rule text-jade-600"
                  />
                  Commission-Eligible Tracks Only
                </label>
                <a href="/api/portal/export?type=commissions" className="btn-outline py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Export Sheet
                </a>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">University</th>
                    <th className="px-4 py-3 font-semibold">Commercial Model / Basis</th>
                    <th className="px-4 py-3 font-semibold">AoA / CoA Rules</th>
                    <th className="px-4 py-3 font-semibold">Payment &amp; Clawback Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {structureRows.slice(0, 100).map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-ink">{u.name}</div>
                        <div className="text-[11px] text-ink-mute">
                          {u.city}, {u.destination.name} ({u.destination.currencyCode})
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            u.commercialModel === 'COMMISSIONABLE'
                              ? 'bg-jade-50 text-jade-700'
                              : 'bg-brand-50 text-brand-800'
                          }`}
                        >
                          {u.commercialModel === 'COMMISSIONABLE'
                            ? 'Commission Eligible (Self-Funded)'
                            : 'Net Service Fee'}
                        </span>
                        <div className="mt-1 text-[11px] text-ink-soft">
                          Basis: {u.commissionBasis || 'NET_SERVICE_FEE'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-soft">
                        <div>AoA: {u.commissionAoaNote || 'Prior written consent'}</div>
                        <div>CoA: {u.commissionCoaNote || 'Not eligible post-offer'}</div>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-soft">
                        {u.commissionClawbackNote ||
                          'Settled after verified student enrollment and full first-year tuition confirmation.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'claims' ? (
          /* TAB 4: QE-Style 8-Stage Commission Claims Workflow */
          <div className="space-y-5">
            {!bankReady && !isAdmin && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amberx-500/40 bg-amberx-50 p-4 text-xs text-amberx-600">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Complete your agency Payout Bank Details before submitting a commission claim.
                </div>
                <button
                  type="button"
                  onClick={() => setTab('payout')}
                  className="rounded-md bg-amberx-600 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  Complete Bank Settings
                </button>
              </div>
            )}

            {/* Submit New Claim Box */}
            {!isAdmin && (
              <form onSubmit={submitClaim} className="card space-y-3 p-5">
                <h2 className="font-display text-base font-bold text-ink">
                  Start a New Commission Claim
                </h2>
                <p className="text-xs text-ink-soft">
                  Select unclaimed commission-eligible applications below to generate a payout
                  claim paid into your verified agency bank account.
                </p>
                {eligibleApps.length === 0 ? (
                  <p className="rounded-lg bg-surface-subtle p-3 text-xs text-ink-mute">
                    No unclaimed commissionable applications currently available. (Standard China
                    scholarship/public tracks operate on Net Service Fees.)
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {eligibleApps.map((app) => {
                        const checked = selectedAppIds.includes(app.id);
                        return (
                          <label
                            key={app.id}
                            className="flex cursor-pointer items-center justify-between rounded-lg border border-rule bg-surface-subtle p-3 text-xs"
                          >
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedAppIds((prev) =>
                                    e.target.checked
                                      ? [...prev, app.id]
                                      : prev.filter((id) => id !== app.id)
                                  )
                                }
                                className="h-4 w-4 rounded border-rule text-jade-600"
                              />
                              <span>
                                <strong className="font-mono text-brand-700">
                                  {app.applicationNo}
                                </strong>{' '}
                                — {app.student.firstName} {app.student.lastName} ·{' '}
                                {app.university.name} ({app.status.replace(/_/g, ' ')})
                              </span>
                            </span>
                            <strong className="text-jade-700">
                              {formatUsd(app.commissionUsd || 0)}
                            </strong>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={claimNote}
                        onChange={(e) => setClaimNote(e.target.value)}
                        placeholder="Optional tuition payment receipt reference or invoice note..."
                        className="input-field flex-1"
                      />
                      <button
                        type="submit"
                        disabled={!bankReady || selectedAppIds.length === 0}
                        className="btn-primary py-2 text-xs"
                      >
                        Submit Commission Claim
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* 8-Stage Claim Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {CLAIM_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setClaimStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                    claimStatusFilter === st
                      ? 'bg-brand-800 text-white'
                      : 'border border-rule bg-white text-ink-soft'
                  }`}
                >
                  {st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <div className="card overflow-hidden">
              {filteredClaims.length === 0 ? (
                <div className="p-10 text-center text-sm text-ink-soft">
                  No commission claims in this status yet.
                  {commissionItems.length > 0 && (
                    <span className="mt-1 block text-xs text-ink-mute">
                      You have {commissionItems.length} commission ledger item(s) tracked in your
                      pipeline.
                    </span>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Claim Code</th>
                        <th className="px-4 py-3 font-semibold">Applications &amp; Payout Account</th>
                        <th className="px-4 py-3 font-semibold">Total USD</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        {isAdmin && <th className="px-4 py-3 text-right font-semibold">Ops Update</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {filteredClaims.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-mono text-[11px] font-bold text-brand-700">
                            {c.claimCode}
                            <div className="font-sans text-[10px] font-normal text-ink-mute">
                              {new Date(c.submittedAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-ink">
                              {c.items.map((i) => i.application.applicationNo).join(', ')}
                            </div>
                            <div className="text-[11px] text-ink-soft">{c.bankSnapshot}</div>
                            {c.agencyNote && (
                              <div className="text-[11px] text-ink-mute">Note: {c.agencyNote}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-display text-sm font-extrabold text-jade-700">
                            {formatUsd(c.totalAmountUsd)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold uppercase">
                              {c.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right">
                              <select
                                value={c.status}
                                onChange={(e) => void updateClaimStatus(c.id, e.target.value)}
                                className="rounded border border-rule bg-white px-2 py-1 text-[11px] font-semibold"
                              >
                                {CLAIM_STATUSES.filter((s) => s !== 'ALL').map((s) => (
                                  <option key={s} value={s}>
                                    {s.replace(/_/g, ' ')}
                                  </option>
                                ))}
                              </select>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* TAB 5: Verified Payout Bank Settings */
          <form onSubmit={savePayoutSettings} className="card max-w-2xl space-y-4 p-6">
            <h2 className="font-display text-lg font-bold text-brand-950">
              Verified Payout Account Settings
            </h2>
            <p className="text-xs text-ink-soft">
              Used for all commission claims and wallet refunds. Account holder name must match your
              registered agency entity.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Payout Method *</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as 'SEPA' | 'SWIFT' | 'WISE')}
                  className="input-field"
                >
                  <option value="SEPA">SEPA (Europe EUR/USD)</option>
                  <option value="SWIFT">International SWIFT Wire</option>
                  <option value="WISE">Wise Business</option>
                </select>
              </div>
              <div>
                <label className="label-text">Account Holder Legal Name *</label>
                <input
                  required
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Account Number / IBAN *</label>
                <input
                  required
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Bank Name *</label>
                <input
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">SWIFT / BIC Code *</label>
                <input
                  required
                  value={swiftCode}
                  onChange={(e) => setSwiftCode(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Branch / Routing / IFSC</label>
                <input
                  value={bankBranch}
                  onChange={(e) => setBankBranch(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <button type="submit" className="btn-navy py-2.5 text-xs">
              Save Verified Payout Account
            </button>
          </form>
        )}
      </div>
    </PortalShell>
  );
}

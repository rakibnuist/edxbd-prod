'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';
import { PortalShell } from '@/components/portal/PortalShell';

interface MailboxItem {
  id: string;
  category: string;
  senderName: string;
  title: string;
  summary: string;
  body: string;
  intakeLabel: string | null;
  deadlineDate: string | null;
  attachmentUrl: string | null;
  isPinned: boolean;
  destination: { id: string; name: string; slug: string } | null;
  isRead: boolean;
  isStarred: boolean;
  createdAt: string;
}

export function PortalMailboxClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MailboxItem[]>([]);
  const [destinations, setDestinations] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [starredCount, setStarredCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMail, setActiveMail] = useState<MailboxItem | null>(null);

  // Admin broadcast compose modal
  const [showCompose, setShowCompose] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCategory, setNewCategory] = useState<'DEADLINE' | 'FEE_WAIVER' | 'SCHOLARSHIP' | 'POLICY' | 'UPDATE'>('UPDATE');
  const [newDestinationId, setNewDestinationId] = useState('');
  const [newIntakeLabel, setNewIntakeLabel] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newPinned, setNewPinned] = useState(false);
  const [composing, setComposing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (filter && filter !== 'all') sp.set('filter', filter);
      if (q.trim()) sp.set('q', q.trim());
      const res = await fetch(`/api/portal/mailbox?${sp.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setItems(d.items || []);
      setDestinations(d.destinations || []);
      setUnreadCount(d.unreadCount || 0);
      setStarredCount(d.starredCount || 0);
      setTotalCount(d.totalCount || 0);
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 120);
    return () => clearTimeout(t);
  }, [load]);

  const mutateMailbox = async (
    ids: string[],
    action: 'MARK_READ' | 'MARK_UNREAD' | 'TOGGLE_STAR'
  ) => {
    if (ids.length === 0) return;
    await fetch('/api/portal/mailbox', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, action }),
    });
    setSelectedIds([]);
    await load();
  };

  const openMail = async (mail: MailboxItem) => {
    setActiveMail({ ...mail, isRead: true });
    if (!mail.isRead) {
      await fetch('/api/portal/mailbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [mail.id], action: 'MARK_READ' }),
      });
      setItems((prev) => prev.map((m) => (m.id === mail.id ? { ...m, isRead: true } : m)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposing(true);
    try {
      const res = await fetch('/api/portal/mailbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          summary: newSummary,
          body: newBody,
          category: newCategory,
          destinationId: newDestinationId || null,
          intakeLabel: newIntakeLabel || undefined,
          deadlineDate: newDeadline || undefined,
          isPinned: newPinned,
        }),
      });
      if (res.ok) {
        setShowCompose(false);
        setNewTitle('');
        setNewSummary('');
        setNewBody('');
        setNewIntakeLabel('');
        setNewDeadline('');
        setNewPinned(false);
        await load();
      }
    } finally {
      setComposing(false);
    }
  };

  const allSelected = items.length > 0 && selectedIds.length === items.length;

  return (
    <PortalShell user={user}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold uppercase tracking-wide text-slate-900 sm:text-2xl">
              Inbox
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Admissions bulletins, intake deadlines, scholarship notices, and policy alerts from
              the partner desk.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCompose(true)}
                className="btn-primary py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Broadcast Notice
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills + Search Bar */}
        <div className="ap-card space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: `All (${totalCount})` },
                { key: 'unread', label: `Unread (${unreadCount})` },
                { key: 'starred', label: `Starred (${starredCount})` },
                { key: 'deadline', label: 'Deadlines' },
                { key: 'scholarship', label: 'Scholarships' },
                { key: 'policy', label: 'Policy' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setFilter(t.key);
                    setActiveMail(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filter === t.key
                      ? 'bg-[var(--ap-brand)] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search mail…"
                className="input-field py-1.5 pl-8 text-xs"
              />
            </div>
          </div>

          {/* Gmail-Style Bulk Action Toolbar */}
          {!activeMail && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>Select all</span>
                </label>

                {selectedIds.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void mutateMailbox(selectedIds, 'MARK_READ')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                    >
                      <MailOpen className="h-3.5 w-3.5" /> Mark as read
                    </button>
                    <button
                      type="button"
                      onClick={() => void mutateMailbox(selectedIds, 'MARK_UNREAD')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                    >
                      <Mail className="h-3.5 w-3.5" /> Mark unread
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void load()}
                  className="inline-flex items-center gap-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                  title="Refresh"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11.5px] text-slate-500 ap-num">
                <span className="font-semibold text-slate-700">{unreadCount} unread</span>
                <span>
                  {items.length > 0 ? `1–${items.length} of ${items.length}` : '0 messages'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Reading Pane OR List */}
        {activeMail ? (
          <div className="ap-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
              <button
                type="button"
                onClick={() => setActiveMail(null)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ap-brand)] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Inbox
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void mutateMailbox([activeMail.id], 'TOGGLE_STAR');
                    setActiveMail((prev) => (prev ? { ...prev, isStarred: !prev.isStarred } : null));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      activeMail.isStarred ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                    }`}
                  />
                  {activeMail.isStarred ? 'Starred' : 'Star'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void mutateMailbox([activeMail.id], 'MARK_UNREAD');
                    setActiveMail(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Mail className="h-3.5 w-3.5" /> Mark unread
                </button>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[var(--ap-tint)] px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-[var(--ap-brand)]">
                  {activeMail.category.replace(/_/g, ' ')}
                </span>
                {activeMail.destination && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-700">
                    {activeMail.destination.name}
                  </span>
                )}
                {activeMail.intakeLabel && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                    {activeMail.intakeLabel}
                  </span>
                )}
                {activeMail.deadlineDate && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10.5px] font-bold text-rose-700">
                    <Calendar className="h-3 w-3" />
                    Deadline:{' '}
                    {new Date(activeMail.deadlineDate).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>

              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {activeMail.title}
              </h2>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-500">
                <span>
                  From: <strong className="text-slate-800">{activeMail.senderName}</strong>
                </span>
                <span className="ap-num">
                  {new Date(activeMail.createdAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {activeMail.body}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                {activeMail.attachmentUrl && (
                  <a
                    href={activeMail.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline py-2 text-xs"
                  >
                    <Paperclip className="h-3.5 w-3.5" /> Open Attachment{' '}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {activeMail.destination && (
                  <Link
                    href={toHref(`/courses?destination=${activeMail.destination.slug}`)}
                    className="btn-primary py-2 text-xs"
                  >
                    Browse {activeMail.destination.name} Programs
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="ap-card overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading mailbox…
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="mt-3 font-display text-sm font-bold text-slate-900">
                  No messages in this view
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Partner bulletins, university updates, and intake deadline alerts appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-3 px-4 py-3 text-xs transition hover:bg-slate-50 ${
                        item.isRead ? 'bg-white' : 'bg-indigo-50/35'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((id) => id !== item.id)
                          )
                        }
                        aria-label={`Select ${item.title}`}
                        className="h-4 w-4 shrink-0 rounded border-slate-300"
                      />

                      <button
                        type="button"
                        onClick={() => void mutateMailbox([item.id], 'TOGGLE_STAR')}
                        aria-label={item.isStarred ? 'Unstar' : 'Star'}
                        className="shrink-0 text-slate-400 hover:text-amber-500"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            item.isStarred ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => void openMail(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`hidden w-36 shrink-0 truncate sm:block ${
                            item.isRead ? 'font-medium text-slate-600' : 'font-extrabold text-slate-900'
                          }`}
                        >
                          {item.isPinned && (
                            <Pin className="mr-1 inline h-3 w-3 text-amber-600" />
                          )}
                          {item.senderName}
                        </span>

                        <div className="min-w-0 flex-1 truncate">
                          <span
                            className={
                              item.isRead
                                ? 'font-semibold text-slate-700'
                                : 'font-extrabold text-slate-950'
                            }
                          >
                            {item.title}
                          </span>
                          <span className="ml-1.5 text-slate-500">— {item.summary}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {item.attachmentUrl && (
                            <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 md:inline">
                            {item.category.replace(/_/g, ' ')}
                          </span>
                          <span
                            className={`w-14 text-right text-[11px] ap-num ${
                              item.isRead ? 'text-slate-400' : 'font-bold text-slate-800'
                            }`}
                          >
                            {new Date(item.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Admin Compose Broadcast Modal */}
      {showCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCompose}
            className="w-full max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                Publish Partner Mailbox Notice
              </h2>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as typeof newCategory)}
                  className="input-field"
                >
                  <option value="UPDATE">General Update</option>
                  <option value="DEADLINE">Intake Deadline</option>
                  <option value="SCHOLARSHIP">Scholarship Alert</option>
                  <option value="FEE_WAIVER">Fee Waiver / Promo</option>
                  <option value="POLICY">Policy / Visa Notice</option>
                </select>
              </div>
              <div>
                <label className="label-text">Destination (Optional)</label>
                <select
                  value={newDestinationId}
                  onChange={(e) => setNewDestinationId(e.target.value)}
                  className="input-field"
                >
                  <option value="">All Destinations</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-text">Subject / Headline *</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Spring 2027 Cyprus & Greece Admissions Deadline"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text">Short Preview Summary *</label>
              <input
                required
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="One-line inbox preview..."
                className="input-field"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Intake Label</label>
                <input
                  value={newIntakeLabel}
                  onChange={(e) => setNewIntakeLabel(e.target.value)}
                  placeholder="e.g., September 2027"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Deadline Date (Shows on Dashboard)</label>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Full Message Body *</label>
              <textarea
                required
                rows={5}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                className="input-field"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={newPinned}
                onChange={(e) => setNewPinned(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Pin to top of partner inbox
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="btn-outline py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={composing} className="btn-primary py-2 text-xs">
                {composing ? 'Publishing…' : 'Send to Partner Mailbox'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalShell>
  );
}

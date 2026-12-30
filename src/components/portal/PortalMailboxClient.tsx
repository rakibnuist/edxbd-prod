'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CalendarClock, Plus } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface AnnouncementRow {
  id: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  intakeLabel: string | null;
  deadlineDate: string | null;
  isPinned: boolean;
  createdAt: string;
  destination: { name: string } | null;
}

export function PortalMailboxClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [category, setCategory] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Ops Broadcast Form
  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [newCat, setNewCat] = useState<'DEADLINE' | 'FEE_WAIVER' | 'SCHOLARSHIP' | 'POLICY' | 'UPDATE'>('UPDATE');
  const [intakeLabel, setIntakeLabel] = useState('September 2027');
  const [deadlineDate, setDeadlineDate] = useState('');

  const load = useCallback(async () => {
    const sp = category ? `?category=${encodeURIComponent(category)}` : '';
    const res = await fetch(`/api/portal/announcements${sp}`);
    if (!res.ok) return;
    const d = await res.json();
    const list: AnnouncementRow[] = d.announcements || [];
    setItems(list);
    setSelectedId((prev) => prev || list[0]?.id || null);
  }, [category]);

  useEffect(() => {
    void load();
  }, [load]);

  const postBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/portal/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: newCat,
        title,
        summary,
        body,
        intakeLabel,
        deadlineDate: deadlineDate || undefined,
        isPinned: newCat === 'DEADLINE',
      }),
    });
    if (res.ok) {
      setShowCompose(false);
      setTitle('');
      setSummary('');
      setBody('');
      await load();
    }
  };

  const selected = items.find((i) => i.id === selectedId) || items[0] || null;

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              Partner Mailbox &amp; Policy Bulletins
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              Official intake deadlines, scholarship updates, fee waivers, and admissions notices
              from EduExpress Global HQ.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCompose((v) => !v)}
              className="btn-primary py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Broadcast Update
            </button>
          )}
        </div>

        {showCompose && isAdmin && (
          <form onSubmit={postBroadcast} className="card space-y-3 p-5">
            <h2 className="font-display text-base font-bold text-ink">
              Publish Partner Bulletin / Intake Deadline
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as typeof newCat)}
                className="input-field"
              >
                <option value="UPDATE">General Update</option>
                <option value="DEADLINE">Intake Deadline</option>
                <option value="SCHOLARSHIP">Scholarship Notice</option>
                <option value="FEE_WAIVER">Fee Waiver</option>
                <option value="POLICY">Policy / Visa Alert</option>
              </select>
              <input
                value={intakeLabel}
                onChange={(e) => setIntakeLabel(e.target.value)}
                placeholder="Intake (e.g. September 2027)"
                className="input-field"
              />
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="input-field"
              />
            </div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline..."
              className="input-field"
            />
            <input
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short 1-line summary..."
              className="input-field"
            />
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Full announcement details..."
              className="input-field"
            />
            <button type="submit" className="btn-navy py-2 text-xs">
              Publish to All Partners
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-1.5">
          {['', 'DEADLINE', 'SCHOLARSHIP', 'POLICY', 'FEE_WAIVER', 'UPDATE'].map((c) => (
            <button
              key={c || 'ALL'}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                category === c
                  ? 'bg-brand-700 text-white'
                  : 'border border-rule bg-white text-ink-soft'
              }`}
            >
              {c ? c.replace(/_/g, ' ') : 'All Bulletins'}
            </button>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="card divide-y divide-rule overflow-hidden lg:col-span-5">
            {items.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedId(a.id)}
                className={`block w-full p-4 text-left transition ${
                  selected?.id === a.id ? 'bg-brand-50/70' : 'hover:bg-surface-subtle'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                  <span className="text-brand-700">{a.category}</span>
                  <span className="text-ink-mute">{new Date(a.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-ink">{a.title}</div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-soft">{a.summary}</p>
              </button>
            ))}
          </div>

          <div className="card p-6 lg:col-span-7">
            {selected ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 font-bold uppercase text-brand-800">
                    <Bell className="h-3 w-3" /> {selected.category}
                  </span>
                  {selected.intakeLabel && (
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-semibold text-ink">
                      {selected.intakeLabel}
                    </span>
                  )}
                  {selected.deadlineDate && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amberx-50 px-2.5 py-0.5 font-bold text-amberx-600">
                      <CalendarClock className="h-3 w-3" /> Cut-off:{' '}
                      {new Date(selected.deadlineDate).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-extrabold text-brand-950">
                  {selected.title}
                </h2>
                <p className="text-sm font-medium text-ink-soft">{selected.summary}</p>
                <div className="border-t border-rule pt-4 text-sm leading-relaxed text-ink">
                  {selected.body}
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-mute">Select an announcement to read.</p>
            )}
          </div>
        </div>
      </div>
    </PortalShell>
  );
}

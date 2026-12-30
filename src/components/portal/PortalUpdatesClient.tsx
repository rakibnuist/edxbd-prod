'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  FileUp,
  Loader2,
  Milestone,
  ReceiptText,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import type { UnifiedUpdateItem } from '@/app/api/portal/updates/route';

type FilterTab = 'all' | 'stages' | 'documents' | 'payments';

export function PortalUpdatesClient({ user }: { user: SessionUser }) {
  const [category, setCategory] = useState<FilterTab>('all');
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<UnifiedUpdateItem[]>([]);
  const [counts, setCounts] = useState({ all: 0, stages: 0, documents: 0, payments: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/portal/updates?category=${category}`);
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      if (data.counts) setCounts(data.counts);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void load();
  }, [load]);

  const tabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'stages', label: 'Stages', count: counts.stages },
    { key: 'documents', label: 'Documents', count: counts.documents },
    { key: 'payments', label: 'Payments', count: counts.payments },
  ];

  const iconFor = (cat: UnifiedUpdateItem['category']) => {
    if (cat === 'documents') {
      return (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <FileUp className="h-4 w-4" />
        </span>
      );
    }
    if (cat === 'payments') {
      return (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amberx-50 text-amberx-600">
          <ReceiptText className="h-4 w-4" />
        </span>
      );
    }
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-jade-50 text-jade-700">
        <Milestone className="h-4 w-4" />
      </span>
    );
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Updates</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              Everything that moved on your students, newest first.
            </p>
          </div>
          <Link href="/portal/applications" className="btn-outline py-2 text-xs">
            View applications
          </Link>
        </div>

        {/* Segmented Filter Pills (GAConnt pattern) */}
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-rule bg-white p-1.5">
          {tabs.map((t) => {
            const active = category === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setCategory(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand-700 text-white'
                    : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ap-num ${
                    active ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-mute'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Chronological Feed Card */}
        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading updates...
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Bell className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">Nothing to show yet</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-ink-soft">
                Once you submit a student application, every offer letter, JW201/202 upload,
                document check, and bill settlement appears here in real time.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 transition hover:bg-surface-subtle/70"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    {iconFor(item.category)}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{item.title}</span>
                        {item.studentName && (
                          <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink">
                            {item.studentName}
                          </span>
                        )}
                        {item.applicationNo && (
                          <span className="text-[11px] font-mono text-ink-mute">
                            {item.applicationNo}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.summary}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-mute">
                        <span>{item.actor}</span>
                        {item.meta && (
                          <>
                            <span>·</span>
                            <span>{item.meta}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <span className="text-xs text-ink-mute ap-num">
                      {new Date(item.createdAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {item.applicationId && (
                      <Link
                        href={`/portal/applications/${item.applicationId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-rule bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                      >
                        Open <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}

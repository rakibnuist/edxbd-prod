'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  ExternalLink,
  FolderKanban,
  Headphones,
  Loader2,
  MessageSquare,
  Search,
  Send,
  User,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import type { ChatThreadSummary } from '@/app/api/portal/chat/route';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';
import { PortalShell } from '@/components/portal/PortalShell';

type ChannelKey = 'SUPPORT' | 'APPLICATION' | 'UNIVERSITY' | 'STUDENT';

interface ChatMsg {
  id: string;
  authorName: string;
  authorRole: string;
  body: string;
  eventType?: string;
  createdAt: string;
}

const CHANNELS: Array<{
  key: ChannelKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'SUPPORT', label: 'Support', icon: Headphones },
  { key: 'APPLICATION', label: 'Application', icon: FolderKanban },
  { key: 'UNIVERSITY', label: 'University', icon: Building2 },
  { key: 'STUDENT', label: 'Student', icon: User },
];

export function PortalChatClient({ user }: { user: SessionUser }) {
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);

  const [channel, setChannel] = useState<ChannelKey>('APPLICATION');
  const [searchKey, setSearchKey] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [threadsByChannel, setThreadsByChannel] = useState<Record<ChannelKey, ChatThreadSummary[]>>({
    SUPPORT: [],
    APPLICATION: [],
    UNIVERSITY: [],
    STUDENT: [],
  });
  const [selectedThread, setSelectedThread] = useState<ChatThreadSummary | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async (targetChannel?: ChannelKey, targetRoom?: string) => {
    const ch = targetChannel || channel;
    const sp = new URLSearchParams({ channel: ch });
    if (targetRoom) sp.set('roomKey', targetRoom);
    const res = await fetch(`/api/portal/chat?${sp.toString()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const d = await res.json();
    setThreadsByChannel(d.threads);
    if (targetRoom) {
      setMessages(d.messages || []);
    }
  }, [channel]);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ channel });
    fetch(`/api/portal/chat?${sp.toString()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d?.threads) setThreadsByChannel(d.threads);
      })
      .finally(() => {
        if (active) setLoadingThreads(false);
      });
    return () => {
      active = false;
    };
  }, [channel]);

  const openThread = async (thread: ChatThreadSummary) => {
    setSelectedThread(thread);
    setLoadingMessages(true);
    try {
      await loadThreads(thread.channel, thread.roomKey);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/portal/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: selectedThread.channel,
          roomKey: selectedThread.roomKey,
          roomTitle: selectedThread.title,
          body: draft.trim(),
          agencyId: selectedThread.agencyId,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setDraft('');
        if (d.message) {
          setMessages((prev) => [...prev, d.message]);
        }
        void loadThreads(selectedThread.channel, selectedThread.roomKey);
      }
    } finally {
      setSending(false);
    }
  };

  const currentThreads = (threadsByChannel[channel] || []).filter((t) => {
    if (!searchKey.trim()) return true;
    return `${t.title} ${t.subtitle} ${t.badge || ''}`
      .toLowerCase()
      .includes(searchKey.trim().toLowerCase());
  });

  return (
    <PortalShell user={user}>
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-xl font-extrabold uppercase tracking-wide text-slate-900 sm:text-2xl">
            Chat System
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Direct messaging across Support, Application dossiers, University desks, and Student
            threads.
          </p>
        </div>

        <div className="ap-card grid min-h-[560px] overflow-hidden lg:grid-cols-12">
          {/* Left Panel: 4 Channel Tabs + Search + Thread List */}
          <div className="flex flex-col border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50/80 p-1">
              {CHANNELS.map((c) => {
                const Icon = c.icon;
                const active = channel === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setChannel(c.key);
                      setSelectedThread(null);
                      setMessages([]);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[10.5px] font-bold transition ${
                      active
                        ? 'bg-[var(--ap-brand)] text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-b border-slate-100 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={searchKey}
                  onChange={(e) => setSearchKey(e.target.value)}
                  placeholder="Search conversation..."
                  className="input-field py-1.5 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="max-h-[460px] flex-1 divide-y divide-slate-100 overflow-y-auto">
              {loadingThreads ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading chats…
                </div>
              ) : currentThreads.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-slate-400">
                  No conversations found in {channel.toLowerCase()}.
                </div>
              ) : (
                currentThreads.map((t) => {
                  const isSelected =
                    selectedThread?.channel === t.channel && selectedThread?.roomKey === t.roomKey;
                  return (
                    <button
                      key={`${t.channel}:${t.roomKey}`}
                      type="button"
                      onClick={() => void openThread(t)}
                      className={`block w-full px-4 py-3 text-left transition ${
                        isSelected
                          ? 'bg-[var(--ap-tint)]/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-900">
                          {t.badge && (
                            <span className="mr-1.5 font-mono text-[10.5px] font-bold text-[var(--ap-brand)]">
                              {t.badge}
                            </span>
                          )}
                          {t.title}
                        </span>
                        {t.lastAt && (
                          <span className="shrink-0 text-[10px] text-slate-400 ap-num">
                            {new Date(t.lastAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                        {t.subtitle}
                      </div>
                      {t.lastMessage && (
                        <div className="mt-0.5 truncate text-[11px] text-slate-400">
                          {t.lastMessage}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Selected Chat Room */}
          <div className="flex flex-col bg-slate-50/40 lg:col-span-8">
            {!selectedThread ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-400 shadow-xs">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <h2 className="mt-3 font-display text-base font-bold text-slate-900">
                  Select a Chat Head / Room
                </h2>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Select a conversation from the left panel to view updates or message the admissions
                  desk in real time.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {selectedThread.badge && (
                        <span className="rounded bg-[var(--ap-tint)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ap-brand)]">
                          {selectedThread.badge}
                        </span>
                      )}
                      <h2 className="truncate font-display text-sm font-bold text-slate-900">
                        {selectedThread.title}
                      </h2>
                    </div>
                    <p className="truncate text-[11px] text-slate-500">{selectedThread.subtitle}</p>
                  </div>

                  {selectedThread.href && (
                    <Link
                      href={toHref(selectedThread.href.replace(/^\/portal/, ''))}
                      className="btn-outline py-1.5 text-[11px]"
                    >
                      Open Dossier <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>

                <div className="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-5">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading messages…
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">
                      No messages in this thread yet. Write below to start the conversation.
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isSelf = m.authorName === user.fullName;
                      const isSystem = m.eventType === 'STATUS_CHANGE';
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs ${
                              isSystem
                                ? 'border border-amber-200 bg-amber-50 text-amber-950'
                                : isSelf
                                  ? 'bg-[var(--ap-brand)] text-white'
                                  : 'border border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <div
                              className={`flex items-center justify-between gap-4 text-[10px] font-bold ${
                                isSelf && !isSystem ? 'text-white/75' : 'text-slate-400'
                              }`}
                            >
                              <span>{m.authorName}</span>
                              <span>
                                {new Date(m.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="mt-1 whitespace-pre-line leading-relaxed">{m.body}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${selectedThread.title}…`}
                    className="input-field py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="btn-primary shrink-0 px-4 py-2 text-xs"
                  >
                    {sending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </PortalShell>
  );
}

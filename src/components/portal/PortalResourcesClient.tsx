'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, ExternalLink, Library, MessageCircle, Video } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface ResourceRow {
  id: string;
  resourceType: string;
  title: string;
  description: string;
  fileUrl: string;
  updatedLabel: string;
  destination: { name: string; slug: string } | null;
}

interface ConnectUni {
  id: string;
  name: string;
  city: string;
  logo: string | null;
  isCscDesignated: boolean;
  commercialModel: string;
  repContactName: string | null;
  repContactEmail: string | null;
  repContactWhatsapp: string | null;
  destination: { name: string };
}

interface EventReq {
  id: string;
  eventType: string;
  preferredDate: string;
  expectedSeats: number;
  status: string;
  university: { name: string; city: string };
}

export function PortalResourcesClient({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<'library' | 'connect'>('library');
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [universities, setUniversities] = useState<ConnectUni[]>([]);
  const [events, setEvents] = useState<EventReq[]>([]);

  const [reqUniId, setReqUniId] = useState('');
  const [eventType, setEventType] = useState<
    'ONLINE_WEBINAR' | 'ON_SITE_FAIR' | 'COUNSELOR_TRAINING' | 'ONE_ON_ONE_ASSESSMENT'
  >('ONLINE_WEBINAR');
  const [preferredDate, setPreferredDate] = useState('');
  const [expectedSeats, setExpectedSeats] = useState('30');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    const [rRes, cRes] = await Promise.all([
      fetch('/api/portal/resources'),
      fetch('/api/portal/connect'),
    ]);
    if (rRes.ok) {
      const d = await rRes.json();
      setResources(d.resources || []);
    }
    if (cRes.ok) {
      const d = await cRes.json();
      setUniversities(d.universities || []);
      setEvents(d.requests || []);
      if (d.universities?.[0]) setReqUniId((p) => p || d.universities[0].id);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        universityId: reqUniId,
        eventType,
        preferredDate,
        expectedSeats: Number(expectedSeats || 25),
        notes,
      }),
    });
    if (res.ok) {
      setFeedback('University Connect event request submitted! Our B2B desk will confirm scheduling.');
      setPreferredDate('');
      setNotes('');
      await load();
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-950">
            Learning Resources &amp; University Connect
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft">
            Country guides, China Visa/Apostille/CSCA SOPs, counselor decks, and joint university
            webinar &amp; fair requests.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-rule bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold ${
              tab === 'library' ? 'bg-brand-700 text-white' : 'text-ink-soft'
            }`}
          >
            <Library className="h-3.5 w-3.5" /> Partner Resource Library ({resources.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('connect')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold ${
              tab === 'connect' ? 'bg-brand-700 text-white' : 'text-ink-soft'
            }`}
          >
            <Video className="h-3.5 w-3.5" /> University Connect &amp; Events
          </button>
        </div>

        {tab === 'library' ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {resources.map((r) => (
              <a
                key={r.id}
                href={r.fileUrl}
                target={r.fileUrl.startsWith('http') ? '_blank' : undefined}
                rel={r.fileUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="card flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-brand-300"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                    <span className="rounded bg-brand-50 px-2 py-0.5 text-brand-800">
                      {r.resourceType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-ink-mute">{r.destination?.name || 'Global'}</span>
                  </div>
                  <h2 className="mt-2.5 font-display text-base font-bold text-ink">{r.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{r.description}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-jade-700">
                  Open Resource <ExternalLink className="h-3.5 w-3.5" />
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {feedback && (
              <div className="rounded-xl border border-jade-600/30 bg-jade-50 px-4 py-3 text-xs font-semibold text-jade-700">
                {feedback}
              </div>
            )}

            <form onSubmit={submitEvent} className="card grid gap-3 p-5 md:grid-cols-5 md:items-end">
              <div className="md:col-span-2">
                <label className="label-text">Select Partner University</label>
                <select
                  value={reqUniId}
                  onChange={(e) => setReqUniId(e.target.value)}
                  className="input-field"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Event Type</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as typeof eventType)}
                  className="input-field"
                >
                  <option value="ONLINE_WEBINAR">Online Student Webinar</option>
                  <option value="COUNSELOR_TRAINING">Counselor Training</option>
                  <option value="ONE_ON_ONE_ASSESSMENT">1-on-1 Profile Clinic</option>
                  <option value="ON_SITE_FAIR">On-Site Education Fair</option>
                </select>
              </div>
              <div>
                <label className="label-text">Preferred Date *</label>
                <input
                  type="date"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <button type="submit" className="btn-primary w-full py-2.5 text-xs">
                  <Calendar className="h-3.5 w-3.5" /> Request Event
                </button>
              </div>
              <div className="md:col-span-4">
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Expected student nationalities, target degrees (Bachelor/MBBS/Master), or special topics..."
                  className="input-field"
                />
              </div>
              <div>
                <input
                  type="number"
                  value={expectedSeats}
                  onChange={(e) => setExpectedSeats(e.target.value)}
                  placeholder="Seats"
                  className="input-field"
                />
              </div>
            </form>

            {events.length > 0 && (
              <div className="card p-4">
                <h3 className="font-display text-sm font-bold text-ink">Your Event Requests</h3>
                <div className="mt-2 space-y-2">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule bg-surface-subtle px-3.5 py-2 text-xs"
                    >
                      <span>
                        <strong className="text-ink">{ev.university.name}</strong> ·{' '}
                        {ev.eventType.replace(/_/g, ' ')} ({ev.preferredDate} · {ev.expectedSeats} seats)
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase">
                        {ev.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {universities.slice(0, 12).map((u) => {
                const waDigits = (u.repContactWhatsapp || '+8618550629808').replace(/\D/g, '');
                const waMsg = encodeURIComponent(
                  `Hello ${u.repContactName || 'EduExpress Desk'}, I am ${user.fullName} from ${user.agencyName || 'Partner Agency'} inquiring about ${u.name} (${u.city}).`
                );
                return (
                  <div key={u.id} className="card flex flex-col justify-between p-4 text-xs">
                    <div>
                      <div className="font-display text-sm font-bold text-ink">{u.name}</div>
                      <div className="text-[11px] text-ink-mute">
                        {u.city}, {u.destination.name}
                      </div>
                      <div className="mt-2.5 space-y-0.5 text-[11px] text-ink-soft">
                        <div className="font-semibold text-ink">
                          {u.repContactName || 'EduExpress China Desk'}
                        </div>
                        <div>{u.repContactEmail || 'info@eduexpressint.com'}</div>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2 border-t border-rule pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReqUniId(u.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="btn-outline flex-1 py-1.5 text-[11px]"
                      >
                        Request Event
                      </button>
                      <a
                        href={`https://wa.me/${waDigits}?text=${waMsg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-jade-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-jade-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}

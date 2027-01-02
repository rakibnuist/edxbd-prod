'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, Building, ExternalLink, FileCheck2, Plane, Plus } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface ServiceReq {
  id: string;
  requestNo: string;
  serviceType: string;
  studentName: string;
  destination: string;
  details: string;
  preferredDate: string | null;
  status: string;
  createdAt: string;
}

const SERVICE_CARDS = [
  {
    type: 'CSCA_PREP' as const,
    title: 'CSCA Exam Prep Vouchers (cscmaster.com)',
    desc: 'Prepare undergraduate China applicants for the China Scholastic Competency Assessment with mock tests & partner vouchers.',
    icon: BookOpenCheck,
    link: 'https://cscmaster.com',
  },
  {
    type: 'AIRPORT_PICKUP' as const,
    title: 'China Airport Pickup & Transfer',
    desc: 'Coordinated arrival greeting and campus transfer across major Chinese university hub cities.',
    icon: Plane,
  },
  {
    type: 'DORMITORY_BOOKING' as const,
    title: 'Campus Dormitory & Housing Support',
    desc: 'Reserve on-campus international student dormitories or verified nearby apartments before arrival.',
    icon: Building,
  },
  {
    type: 'APOSTILLE_TRANSLATION' as const,
    title: 'Apostille, Notarization & Document Audit',
    desc: 'Guidance on Hague Apostille authentication, certified English/Chinese translations, and embassy legalization.',
    icon: FileCheck2,
  },
];

export function PortalServicesClient({ user }: { user: SessionUser }) {
  const [requests, setRequests] = useState<ServiceReq[]>([]);
  const [serviceType, setServiceType] = useState<
    'CSCA_PREP' | 'AIRPORT_PICKUP' | 'DORMITORY_BOOKING' | 'APOSTILLE_TRANSLATION' | 'TUITION_REMITTANCE'
  >('CSCA_PREP');
  const [studentName, setStudentName] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [details, setDetails] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/portal/services');
    if (!res.ok) return;
    const d = await res.json();
    setRequests(d.requests || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitReq = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceType,
        studentName,
        destination: 'China',
        preferredDate,
        details,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setFeedback(`Service request ${d.request.requestNo} logged with EduExpress International Ops.`);
      setStudentName('');
      setDetails('');
      setPreferredDate('');
      await load();
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-950">
            Allied Services &amp; CSCA Prep Desk
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft">
            Value-added partner services built specifically for international Study in China
            enrollment &amp; arrival logistics.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {SERVICE_CARDS.map((card) => {
            const Icon = card.icon;
            const active = serviceType === card.type;
            return (
              <div
                key={card.type}
                onClick={() => setServiceType(card.type)}
                className={`card cursor-pointer p-5 transition ${
                  active ? 'border-brand-700 ring-1 ring-brand-700/30' : 'hover:border-brand-300'
                }`}
              >
                <Icon className="h-5 w-5 text-brand-700" />
                <h2 className="mt-2.5 font-display text-sm font-bold text-ink">{card.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{card.desc}</p>
                {card.link && (
                  <a
                    href={card.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-jade-700 hover:underline"
                  >
                    Open cscmaster.com <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {feedback && (
          <div className="rounded-xl border border-jade-600/30 bg-jade-50 px-4 py-3 text-xs font-semibold text-jade-700">
            {feedback}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={submitReq} className="card space-y-3 p-5 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-ink">
              Book an Allied Service
            </h2>
            <div>
              <label className="label-text">Service Category</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as typeof serviceType)}
                className="input-field"
              >
                <option value="CSCA_PREP">CSCA Exam Prep Pack (cscmaster.com)</option>
                <option value="AIRPORT_PICKUP">China Airport Pickup</option>
                <option value="DORMITORY_BOOKING">Dormitory / Housing Coordination</option>
                <option value="APOSTILLE_TRANSLATION">Apostille / Certified Translation</option>
                <option value="TUITION_REMITTANCE">Cross-Border Tuition Remittance Guidance</option>
              </select>
            </div>
            <div>
              <label className="label-text">Student Full Name *</label>
              <input
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Target / Arrival Date</label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Details (University, City, Flight or Exam Track) *</label>
              <textarea
                required
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="input-field"
              />
            </div>
            <button type="submit" className="btn-primary w-full py-2.5 text-xs">
              <Plus className="h-3.5 w-3.5" /> Submit Service Request
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-7">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="font-display text-base font-bold text-ink">
                Service Requests Log ({requests.length})
              </h2>
            </div>
            {requests.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-soft">
                No allied service bookings yet.
              </div>
            ) : (
              <div className="divide-y divide-rule">
                {requests.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-brand-700">
                        {r.requestNo}
                      </span>{' '}
                      <strong className="text-ink">{r.studentName}</strong> ·{' '}
                      <span className="font-semibold text-brand-800">
                        {r.serviceType.replace(/_/g, ' ')}
                      </span>
                      <div className="mt-0.5 text-[11px] text-ink-soft">{r.details}</div>
                    </div>
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold uppercase">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PortalShell>
  );
}

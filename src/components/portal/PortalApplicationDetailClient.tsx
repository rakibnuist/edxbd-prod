'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Send,
  Upload,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { APPLICATION_STATUSES, DOCUMENT_TYPES } from '@/lib/b2b-portal/constants';
import { formatDualSingle, formatUsd } from '@/lib/b2b-portal/currency';

interface AppDetail {
  id: string;
  applicationNo: string;
  programNameSnapshot: string;
  levelSnapshot: string;
  intake: string;
  fundingTrack: string;
  status: string;
  commercialModelSnapshot: string;
  universityAppFeeLocal: number | null;
  b2bServiceFeeUsd: number | null;
  commissionUsd: number | null;
  offerLetterUrl: string | null;
  jwFormUrl: string | null;
  agencyNotes: string | null;
  internalNotes: string | null;
  student: {
    studentCode: string;
    firstName: string;
    lastName: string;
    email: string;
    nationality: string;
    passportNumber: string | null;
    highestQualification: string | null;
    gpaScore: string | null;
    englishProficiency: string | null;
  };
  agency: { name: string; code: string; country: string };
  destination: { name: string; currencyCode: string; currencySymbol: string; localPerUsd: number };
  university: { name: string; city: string; slug: string };
  checklist: Array<{ code: string; label: string; required: boolean }>;
  documents: Array<{
    id: string;
    docType: string;
    fileName: string;
    fileUrl: string;
    status: string;
    uploadedByRole: string;
    createdAt: string;
  }>;
  events: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    eventType: string;
    message: string;
    createdAt: string;
  }>;
  ledgerEntries: Array<{
    id: string;
    entryNo: string;
    entryType: string;
    direction: string;
    amountUsd: number;
    status: string;
    description: string;
  }>;
}

export function PortalApplicationDetailClient({
  user,
  applicationId,
}: {
  user: SessionUser;
  applicationId: string;
}) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [app, setApp] = useState<AppDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Document upload
  const [docType, setDocType] = useState('PASSPORT');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  // Messaging
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Admin status update
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/portal/applications/${applicationId}`);
      if (!res.ok) return;
      const data = await res.json();
      setApp(data.application);
      setNextStatus(data.application.status);
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadMsg('');
    try {
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('file', file);
      const res = await fetch(`/api/portal/applications/${applicationId}/documents`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadMsg(data.error || 'Upload failed');
        return;
      }
      setFile(null);
      setUploadMsg('Uploaded successfully.');
      await load();
    } finally {
      setUploading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/portal/applications/${applicationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText }),
      });
      if (res.ok) {
        setMessageText('');
        await load();
      }
    } finally {
      setSendingMsg(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStatus(true);
    try {
      const res = await fetch(`/api/portal/applications/${applicationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          statusNote,
        }),
      });
      if (res.ok) {
        setStatusNote('');
        await load();
      }
    } finally {
      setSavingStatus(false);
    }
  };

  if (loading || !app) {
    return (
      <PortalShell user={user}>
        <div className="p-10 text-center text-sm text-ink-mute">
          {loading ? 'Loading application dossier...' : 'Application not found.'}
        </div>
      </PortalShell>
    );
  }

  const uploadedTypes = new Set(app.documents.map((d) => d.docType));

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <Link
            href="/portal/applications"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
          </Link>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-brand-700">
                  {app.applicationNo}
                </span>
                <span className="rounded-full bg-brand-700 px-3 py-0.5 text-[11px] font-bold uppercase text-white">
                  {app.status.replace(/_/g, ' ')}
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-brand-950">
                {app.student.firstName} {app.student.lastName} → {app.university.name}
              </h1>
              <p className="mt-0.5 text-xs text-ink-soft">
                {app.levelSnapshot} · {app.programNameSnapshot} · {app.intake} ·{' '}
                {app.fundingTrack.replace(/_/g, ' ')}
              </p>
            </div>

            <div className="card px-4 py-3 text-xs">
              <div className="text-[10px] font-bold uppercase text-ink-mute">
                B2B Commercial Terms
              </div>
              {app.commercialModelSnapshot === 'COMMISSIONABLE' ? (
                <div className="mt-0.5 font-bold text-jade-700">
                  Commission Eligible: {formatUsd(app.commissionUsd || 0)}
                </div>
              ) : (
                <div className="mt-0.5 font-bold text-brand-800">
                  Net Service Fee: {formatUsd(app.b2bServiceFeeUsd || 0)}
                </div>
              )}
              <div className="mt-0.5 text-[11px] text-ink-mute">
                Univ. App Fee: {formatDualSingle(app.universityAppFeeLocal, app.destination, 'BOTH')}
              </div>
            </div>
          </div>
        </div>

        {/* Admin Ops Controls */}
        {isAdmin && (
          <form
            onSubmit={handleStatusUpdate}
            className="card grid gap-3 border-brand-300 bg-brand-50/50 p-4 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-4">
              <label className="label-text">Ops Admin: Update Application Stage</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="input-field"
              >
                {APPLICATION_STATUSES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-6">
              <label className="label-text">Status Update Note (Visible to Agency)</label>
              <input
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Conditional Offer uploaded in Documents section."
                className="input-field"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingStatus}
                className="btn-navy w-full py-2.5 text-xs"
              >
                {savingStatus ? 'Saving...' : 'Update Stage'}
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Student Info + Document Vault */}
          <div className="space-y-6 lg:col-span-7">
            <div className="card p-5">
              <h2 className="font-display text-base font-bold text-ink">
                Applicant Profile
              </h2>
              <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-ink-mute">Student Code:</span>{' '}
                  <strong className="text-ink">{app.student.studentCode}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">Nationality:</span>{' '}
                  <strong className="text-ink">{app.student.nationality}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">Email:</span>{' '}
                  <strong className="text-ink">{app.student.email}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">Passport No:</span>{' '}
                  <strong className="text-ink">{app.student.passportNumber || 'Pending'}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">Qualification:</span>{' '}
                  <strong className="text-ink">{app.student.highestQualification || '—'}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">English / GPA:</span>{' '}
                  <strong className="text-ink">
                    {app.student.englishProficiency || '—'} / {app.student.gpaScore || '—'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Document Checklist & Upload */}
            <div className="card p-5">
              <h2 className="font-display text-base font-bold text-ink">
                Document Vault &amp; {app.destination.name} Checklist
              </h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Upload PDF/JPG/PNG/DOCX files (max 10 MB). Ops also uploads official Offer Letters
                and JW201/JW202 forms here.
              </p>

              {/* Checklist Pills */}
              {app.checklist.length > 0 && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {app.checklist.map((item) => {
                    const done = uploadedTypes.has(item.code);
                    return (
                      <div
                        key={item.code}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                          done
                            ? 'border-jade-600/30 bg-jade-50/50 text-jade-700'
                            : 'border-rule bg-surface-subtle text-ink-soft'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            done ? 'text-jade-600' : 'text-ink-mute/50'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Upload Form */}
              <form
                onSubmit={handleUpload}
                className="mt-4 grid gap-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/30 p-4 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-5">
                  <label className="label-text">Document Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="input-field"
                  >
                    {DOCUMENT_TYPES.map((dt) => (
                      <option key={dt.code} value={dt.code}>
                        {dt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-5">
                  <label className="label-text">Select File</label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-ink-soft file:mr-2 file:rounded-md file:border-0 file:bg-brand-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={!file || uploading}
                    className="btn-primary w-full py-2 text-xs"
                  >
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Upload
                  </button>
                </div>
                {uploadMsg && (
                  <p className="text-xs font-medium text-brand-700 sm:col-span-12">{uploadMsg}</p>
                )}
              </form>

              {/* Uploaded Files List */}
              <div className="mt-4 space-y-2">
                {app.documents.length === 0 ? (
                  <p className="text-xs text-ink-mute">No files uploaded yet.</p>
                ) : (
                  app.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-rule bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-brand-700" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{doc.fileName}</div>
                          <div className="text-[11px] text-ink-mute">
                            {doc.docType.replace(/_/g, ' ')} · Uploaded by {doc.uploadedByRole}
                          </div>
                        </div>
                      </div>
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rule px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
                      >
                        <Download className="h-3 w-3" /> Open
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right: Direct B2B Messaging & Audit Timeline */}
          <div className="space-y-6 lg:col-span-5">
            <div className="card flex flex-col p-5">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-brand-700" />
                <h2 className="font-display text-base font-bold text-ink">
                  Direct Admissions Thread &amp; Audit Log
                </h2>
              </div>

              <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                <input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Write a message to EduExpress Admissions Ops..."
                  className="input-field"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !messageText.trim()}
                  className="btn-navy px-3.5 py-2 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
                {app.events.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-lg border p-3 text-xs ${
                      ev.eventType === 'STATUS_CHANGE'
                        ? 'border-brand-200 bg-brand-50/40'
                        : 'border-rule bg-surface-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-ink">{ev.authorName}</span>
                      <span className="text-ink-mute">
                        {new Date(ev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-ink-soft">{ev.message}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Linked Financial Entries */}
            <div className="card p-5">
              <h2 className="font-display text-sm font-bold text-ink">
                Linked Financial Ledger
              </h2>
              {app.ledgerEntries.length === 0 ? (
                <p className="mt-2 text-xs text-ink-mute">No ledger items recorded yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {app.ledgerEntries.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-lg border border-rule bg-surface-subtle p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-brand-700">
                          {l.entryNo}
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-ink">
                          {l.status}
                        </span>
                      </div>
                      <div className="mt-1 font-semibold text-ink">{l.description}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className="text-ink-mute">
                          {l.direction === 'PAYABLE_TO_AGENCY'
                            ? 'Commission Payable'
                            : 'B2B Service Invoice'}
                        </span>
                        <span className="font-bold text-ink">{formatUsd(l.amountUsd)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}

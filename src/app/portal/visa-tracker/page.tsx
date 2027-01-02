import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, CheckCircle2, FileCheck2, Plane } from 'lucide-react';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalShell } from '@/components/portal/PortalShell';

export const dynamic = 'force-dynamic';

export default async function PortalVisaTrackerPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');

  const admin = isAdminRole(user.role);
  const apps = await prisma.application.findMany({
    where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
    orderBy: { updatedAt: 'desc' },
    include: {
      student: { select: { firstName: true, lastName: true, nationality: true, passportNumber: true } },
      university: { select: { name: true, city: true } },
      destination: { select: { name: true, visaType: true } },
    },
  });

  const jwIssued = apps.filter((a) => ['JW_ISSUED', 'VISA_APPLIED', 'VISA_APPROVED'].includes(a.visaStatus)).length;
  const approved = apps.filter((a) => a.visaStatus === 'VISA_APPROVED' || a.status === 'VISA_APPROVED').length;
  const pending = apps.filter((a) => ['JW_PENDING', 'VISA_APPLIED'].includes(a.visaStatus)).length;

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-950">
            Visa &amp; Digital JW201 / JW202 Tracker
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft">
            Track official university visa forms (JW201/JW202/DQ) and X1/X2 student visa milestones
            across all submitted dossiers.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-mute">
              <FileCheck2 className="h-4 w-4 text-brand-700" /> Digital JW201/202 Issued
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-brand-950">
              {jwIssued}
            </div>
          </div>
          <div className="card border-jade-600/30 bg-jade-50/40 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-jade-700">
              <CheckCircle2 className="h-4 w-4 text-jade-600" /> Visas Approved
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-jade-700">
              {approved}
            </div>
          </div>
          <div className="card p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-mute">
              <Plane className="h-4 w-4 text-amberx-500" /> In Progress / Embassy Queue
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-brand-950">
              {pending}
            </div>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                <tr>
                  <th className="px-4 py-3 font-semibold">Application / Student</th>
                  <th className="px-4 py-3 font-semibold">Destination &amp; University</th>
                  <th className="px-4 py-3 font-semibold">Visa Type</th>
                  <th className="px-4 py-3 font-semibold">Application Stage</th>
                  <th className="px-4 py-3 font-semibold">JW / Visa Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {apps.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-subtle/50">
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] font-bold text-brand-700">
                        {a.applicationNo}
                      </div>
                      <div className="font-bold text-ink">
                        {a.student.firstName} {a.student.lastName}
                      </div>
                      <div className="text-[11px] text-ink-mute">
                        {a.student.nationality}
                        {a.student.passportNumber ? ` · PP: ${a.student.passportNumber}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{a.university.name}</div>
                      <div className="text-[11px] text-ink-mute">
                        {a.destination.name} · {a.intake}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {a.destination.visaType || 'Student Visa'}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-semibold text-ink">
                      {a.status.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          a.visaStatus === 'VISA_APPROVED'
                            ? 'bg-jade-100 text-jade-700'
                            : a.visaStatus === 'JW_ISSUED'
                            ? 'bg-brand-100 text-brand-800'
                            : 'bg-surface-muted text-ink-soft'
                        }`}
                      >
                        {a.visaStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/portal/applications/${a.id}`}
                        className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
                      >
                        Open <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Award, CheckCircle2, Download, ShieldAlert } from 'lucide-react';
import { prisma } from '@/lib/b2b-portal/prisma';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Verify Authorized B2B Partner Certificate',
  description:
    'Verify the official EduExpress International Authorized Representative Certificate status and validity period.',
  robots: { index: false, follow: true },
};

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ certCode: string }>;
}) {
  const { certCode } = await params;
  const cert = await prisma.partnerCertificate.findUnique({
    where: { certificateCode: certCode.toUpperCase() },
    include: { agency: { select: { code: true, city: true, country: true, status: true } } },
  });
  if (!cert) notFound();

  const nowMs = new Date().getTime();
  const isValid =
    cert.status === 'ACTIVE' &&
    cert.agency.status === 'ACTIVE' &&
    new Date(cert.validUntil).getTime() >= nowMs;

  return (
    <section className="min-h-[70vh] bg-[#f8fafc] pb-20 pt-[108px] lg:pt-[144px]">
      <div className="mx-auto max-w-xl px-5">
        <Link
          href="/b2b"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-bold text-petrol-700 hover:text-petrol-900"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Back to EduExpress B2B Partner Desk
        </Link>

        <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_60px_-28px_rgba(7,28,46,0.22)]">
          <div
            className={`mx-auto grid size-14 place-items-center rounded-2xl ${
              isValid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {isValid ? <CheckCircle2 size={30} /> : <ShieldAlert size={30} />}
          </div>

          <span
            className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${
              isValid ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}
          >
            <Award size={13} aria-hidden="true" />
            {isValid ? 'Verified Active Partner Certificate' : 'Certificate Expired or Revoked'}
          </span>

          <h1 className="mt-4 font-display text-2xl font-black text-petrol-900 sm:text-3xl">
            {cert.agencyLegalName}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-slate-600">
            {cert.agency.city}, {cert.country} · Agency Code:{' '}
            <span className="font-mono font-bold text-petrol-800">{cert.agency.code}</span>
          </p>

          <dl className="mt-6 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-left text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-slate-500">Credential Title</dt>
              <dd className="font-bold text-petrol-900">
                {cert.certificateTitle || 'Certificate of Agentship'}
              </dd>
            </div>
            {cert.authorizedDestinations && (
              <div className="flex items-center justify-between gap-3">
                <dt className="font-semibold text-slate-500">Authorized Destinations</dt>
                <dd className="text-right font-bold text-petrol-900">
                  {cert.authorizedDestinations}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-slate-500">Certificate ID</dt>
              <dd className="font-mono font-extrabold text-petrol-900">{cert.certificateCode}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-slate-500">Valid From</dt>
              <dd className="font-bold text-petrol-900">
                {new Date(cert.validFrom).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-slate-500">Valid Until</dt>
              <dd className="font-bold text-petrol-900">
                {new Date(cert.validUntil).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-slate-500">Issued By</dt>
              <dd className="font-bold text-petrol-900">{cert.issuedByName}</dd>
            </div>
          </dl>

          {isValid && (
            <div className="mt-5">
              <a
                href={`/api/b2b/certificate/${cert.certificateCode}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f3a5c] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0b2b45]"
              >
                <Download size={14} aria-hidden="true" />
                Download Official Certificate PDF (A4 Landscape)
              </a>
            </div>
          )}

          <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
            Official verification registry of EduExpress International (eduexpressint.com). Authorized partners are bound by written non-poaching, ClearCost™ transparency, and academic-only admissions rules.
          </p>
        </div>
      </div>
    </section>
  );
}

import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { DEFAULT_ALL_DESTINATIONS_LABEL } from '@/lib/b2b-portal/commercial-schedule';

const IssueCertificateSchema = z.object({
  agencyId: z.string().min(1),
  agencyLegalName: z.string().trim().min(2).max(160).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  certificateTitle: z.string().trim().min(3).max(120).optional(),
  authorizedDestinations: z.string().trim().min(2).max(500).optional(),
  partnerTier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional(),
  validityMonths: z.number().int().min(3).max(60).optional(),
  issuedByName: z.string().trim().min(2).max(120).optional(),
  customNote: z.string().trim().max(300).optional(),
});

export async function POST(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const parsed = IssueCertificateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid certificate payload' },
      { status: 400 },
    );
  }

  const agency = await b2bPrisma.agency.findUnique({
    where: { id: parsed.data.agencyId },
  });
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  }

  const year = new Date().getFullYear();
  let certCode = `EE-CERT-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  while (await b2bPrisma.partnerCertificate.findUnique({ where: { certificateCode: certCode } })) {
    certCode = `EE-CERT-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  const now = new Date();
  const months = parsed.data.validityMonths ?? 12;
  const validUntil = new Date(now);
  validUntil.setMonth(validUntil.getMonth() + months);

  const legalName = parsed.data.agencyLegalName || agency.name;
  const city = parsed.data.city || agency.city;
  const country = parsed.data.country || agency.country;
  const authorizedDestinations =
    parsed.data.authorizedDestinations || DEFAULT_ALL_DESTINATIONS_LABEL;
  const certificateTitle = parsed.data.certificateTitle || 'Certificate of Agentship';
  const partnerTier = parsed.data.partnerTier || (agency.tier as 'STANDARD' | 'SILVER' | 'GOLD') || 'STANDARD';
  const issuedByName =
    parsed.data.issuedByName || 'Abdullah Al Rakib, Founder & CEO & Sakib Al Jubaer, Managing Director';

  const certificate = await b2bPrisma.partnerCertificate.create({
    data: {
      certificateCode: certCode,
      agencyId: agency.id,
      agencyLegalName: legalName,
      city,
      country,
      authorizedDestinations,
      partnerTier,
      certificateTitle,
      customNote: parsed.data.customNote || null,
      validFrom: now,
      validUntil,
      status: 'ACTIVE',
      issuedByName,
    },
    include: { agency: { select: { code: true, name: true, contactPhone: true, contactEmail: true } } },
  });

  await b2bPrisma.activityLog.create({
    data: {
      agencyId: agency.id,
      actorName: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'ISSUE_CERTIFICATE',
      entityType: 'PartnerCertificate',
      entityId: certificate.id,
      summary: `Issued ${certificateTitle} (${certCode}) for ${legalName} (${agency.code}) valid until ${validUntil.toISOString().slice(0, 10)}`,
    },
  });

  const configuredUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  const siteBase = (
    configuredUrl && !/localhost|127\.0\.0\.1/i.test(configuredUrl)
      ? configuredUrl
      : 'https://eduexpressint.com'
  ).replace(/\/+$/, '');
  const verifyUrl = `${siteBase}/verify/${certCode}`;
  const pdfUrl = `${siteBase}/api/b2b/certificate/${certCode}/pdf`;
  const shareMessage = [
    `Congratulations ${legalName}!`,
    `EduExpress International has issued your official ${certificateTitle}.`,
    '',
    `Certificate ID: ${certCode}`,
    `Authorized Destinations: ${authorizedDestinations}`,
    `Valid Until: ${validUntil.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    `Download Framed PDF: ${pdfUrl}`,
    `Public Verification Link: ${verifyUrl}`,
    '',
    `You can also access this anytime inside your B2B Partner Portal: ${siteBase}/portal/agreement`,
  ].join('\n');

  const waDigits = (agency.whatsapp || agency.contactPhone || '').replace(/\D/g, '');
  const whatsappUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(shareMessage)}`
    : null;

  return NextResponse.json(
    {
      ok: true,
      certificate,
      verifyUrl,
      pdfUrl: `/api/b2b/certificate/${certCode}/pdf`,
      shareMessage,
      whatsappUrl,
    },
    { status: 201 },
  );
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole as isPortalAdminRole } from '@/lib/b2b-portal/auth';
import { isAdminRole as isMainAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { buildCertificateOfAgentshipPdf } from '@/lib/b2b-portal/certificate-pdf';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ certCode: string }> },
) {
  const { certCode } = await context.params;
  const code = certCode.trim().toUpperCase();

  const cert = await prisma.partnerCertificate.findUnique({
    where: { certificateCode: code },
    include: {
      agency: {
        select: {
          code: true,
          city: true,
          country: true,
          tier: true,
          status: true,
        },
      },
    },
  });

  if (!cert) {
    return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });
  }

  const isPubliclyValid =
    cert.status === 'ACTIVE' &&
    cert.agency.status === 'ACTIVE' &&
    new Date(cert.validUntil).getTime() >= Date.now();

  if (!isPubliclyValid) {
    // Only authenticated HQ admin or owning agency can preview revoked/expired certificates
    const [portalUser, mainAdmin] = await Promise.all([
      getSessionUser(),
      verifyLiveAdminUser(request).catch(() => null),
    ]);
    const isAdmin =
      (portalUser && isPortalAdminRole(portalUser.role)) ||
      Boolean(mainAdmin && isMainAdminRole(mainAdmin.role));
    const isOwner = portalUser?.agencyId === cert.agencyId;
    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: 'Certificate is no longer active for public download' },
        { status: 403 },
      );
    }
  }

  const pdfBytes = await buildCertificateOfAgentshipPdf({
    certificateCode: cert.certificateCode,
    certificateTitle: cert.certificateTitle,
    agencyLegalName: cert.agencyLegalName,
    agencyCode: cert.agency.code,
    city: cert.city || cert.agency.city,
    country: cert.country || cert.agency.country,
    authorizedDestinations: cert.authorizedDestinations,
    partnerTier: cert.partnerTier || cert.agency.tier,
    validFrom: cert.validFrom,
    validUntil: cert.validUntil,
    status: cert.status,
    issuedByName: cert.issuedByName,
    customNote: cert.customNote,
  });

  const safeCode = cert.certificateCode.replace(/[^A-Z0-9_-]/gi, '');
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="EduExpress-Certificate-of-Agentship-${safeCode}.pdf"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

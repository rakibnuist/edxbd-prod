import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { buildSignedAgreementPdf } from '@/lib/b2b-portal/agreement-pdf';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const agreement = await prisma.partnerAgreement.findUnique({
    where: { id },
    include: {
      agency: {
        select: {
          country: true,
          contactEmail: true,
          contactPhone: true,
          commercialTermsJson: true,
        },
      },
    },
  });

  if (!agreement) {
    return NextResponse.json({ error: 'Agreement not found' }, { status: 404 });
  }

  if (!isAdminRole(user.role) && agreement.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const pdfBytes = await buildSignedAgreementPdf({
    ...agreement,
    contactEmail: agreement.agency.contactEmail,
    contactPhone: agreement.agency.contactPhone,
    country: agreement.agency.country,
    commercialTermsJson: agreement.commercialTermsJson || agreement.agency.commercialTermsJson,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="EduExpress-B2B-MOU-${agreement.agreementNo}.pdf"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

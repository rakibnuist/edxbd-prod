import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import {
  buildSignedAgreementPdf,
  verifyAgreementDownloadToken,
} from '@/lib/b2b-portal/agreement-pdf';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ agreementNo: string }> },
) {
  const { agreementNo } = await context.params;
  const normalizedNo = agreementNo.trim().toUpperCase();
  const token = request.nextUrl.searchParams.get('token') || '';

  const tokenValid = verifyAgreementDownloadToken(normalizedNo, token);
  const user = tokenValid ? null : await getSessionUser();

  const agreement = await prisma.partnerAgreement.findUnique({
    where: { agreementNo: normalizedNo },
  });

  if (!agreement) {
    return NextResponse.json({ error: 'Agreement not found' }, { status: 404 });
  }

  if (!tokenValid) {
    if (!user || (!isAdminRole(user.role) && agreement.agencyId !== user.agencyId)) {
      return NextResponse.json({ error: 'Unauthorized download link' }, { status: 401 });
    }
  }

  const pdfBytes = await buildSignedAgreementPdf(agreement);
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="EduExpress-B2B-MOU-${agreement.agreementNo}.pdf"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

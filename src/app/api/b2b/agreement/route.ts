import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { checkRateLimit, getClientIp } from '@/lib/b2b-portal/rate-limit';
import { signAgreementDownloadToken } from '@/lib/b2b-portal/agreement-pdf';
import { B2B_WHATSAPP_DIGITS } from '@/lib/b2b-portal/constants';
import mainPrisma from '@/lib/prisma';
import { notifyB2BPartnerAlert } from '@/lib/alerts';
import { logActivityEvent } from '@/lib/crm-operations';

const PublicOnlineAgreementSchema = z.object({
  companyWebsite: z.string().optional(), // honeypot
  legalName: z.string().trim().min(2, 'Enter registered agency / company legal name').max(160),
  ownerName: z.string().trim().min(2, 'Enter owner or director full name').max(120),
  contactName: z.string().trim().min(2, 'Enter primary contact name').max(120),
  email: z.string().trim().email('Enter a valid work email address').max(160),
  phone: z.string().trim().min(7, 'Enter a valid WhatsApp / phone number').max(40),
  city: z.string().trim().min(2, 'Enter your city').max(100),
  country: z.string().trim().min(2, 'Enter your country').max(100),
  address: z.string().trim().min(5, 'Enter registered office address').max(260),
  tradeLicenseNumber: z.string().trim().min(2, 'Enter Trade License / registration number').max(120),
  website: z.string().trim().max(200).optional(),
  serviceTrack: z.string().trim().min(2).max(120).default('China & Malaysia Multi-Destination Desk'),
  recruitmentCountries: z.string().trim().min(2, 'Specify student markets / destinations').max(300),
  annualGoal: z.coerce.number().int().min(1).max(10000).optional(),
  payoutMethod: z.enum(['SWIFT', 'WISE', 'SEPA', 'LOCAL_BANK', 'DEFER']).default('DEFER'),
  bankAccountName: z.string().trim().max(160).optional(),
  bankAccountNumber: z.string().trim().max(80).optional(),
  bankName: z.string().trim().max(120).optional(),
  swiftCode: z.string().trim().max(40).optional(),
  signedByName: z.string().trim().min(2, 'Type your full legal name to sign').max(120),
  signatoryTitle: z.string().trim().min(2, 'Enter your title / designation').max(120),
  signatureDataUrl: z
    .string()
    .max(320_000)
    .refine(
      (val) => !val || val.startsWith('data:image/png;base64,'),
      'Invalid signature image format',
    )
    .optional()
    .nullable(),
  acceptedTerms: z.literal(true, {
    message: 'You must confirm authority and accept the B2B Agreement terms.',
  }),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`b2b-online-agreement:${ip}`, 5, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many agreement submissions from this network. Please wait a few minutes or message our B2B WhatsApp desk.' },
        { status: 429 },
      );
    }

    const raw = await request.json();
    const parsed = PublicOnlineAgreementSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please complete all required fields to sign the agreement.' },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (d.companyWebsite && d.companyWebsite.trim().length > 0) {
      return NextResponse.json({ ok: true, agreementNo: 'AGR-2027-0000' }, { status: 200 });
    }

    const email = d.email.toLowerCase();
    const userAgent = (request.headers.get('user-agent') || '').slice(0, 220);
    const bankSnapshot =
      d.payoutMethod === 'DEFER' || !d.bankAccountNumber
        ? 'Bank payout details to be added inside Partner Portal prior to first commission settlement'
        : `${d.payoutMethod} · ${d.bankAccountName || d.legalName} · ${d.bankName || 'Bank'} (${d.bankAccountNumber}${d.swiftCode ? `, SWIFT/Routing: ${d.swiftCode}` : ''})`;

    // Reuse existing agency by contactEmail or create a pending agency record
    let agency = await b2bPrisma.agency.findFirst({
      where: { contactEmail: email },
    });

    if (!agency) {
      const slugPrefix = d.legalName
        .replace(/[^A-Za-z0-9]/g, '')
        .toUpperCase()
        .slice(0, 4)
        .padEnd(3, 'X');
      const uniqueCode = `EE-${slugPrefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      agency = await b2bPrisma.agency.create({
        data: {
          code: uniqueCode,
          name: d.legalName,
          ownerName: d.ownerName,
          country: d.country,
          city: d.city,
          address: d.address,
          website: d.website || null,
          registrationNumber: d.tradeLicenseNumber,
          annualStudentGoal: d.annualGoal ?? null,
          contactEmail: email,
          contactPhone: d.phone,
          whatsapp: d.phone,
          status: 'ACTIVE',
          payoutMethod: d.payoutMethod === 'DEFER' ? null : d.payoutMethod,
          bankAccountName: d.bankAccountName || null,
          bankAccountNumber: d.bankAccountNumber || null,
          bankName: d.bankName || null,
          swiftCode: d.swiftCode || null,
        },
      });
    } else {
      agency = await b2bPrisma.agency.update({
        where: { id: agency.id },
        data: {
          ownerName: d.ownerName,
          address: d.address,
          registrationNumber: d.tradeLicenseNumber,
          annualStudentGoal: d.annualGoal ?? agency.annualStudentGoal,
          ...(d.payoutMethod !== 'DEFER' && d.bankAccountNumber
            ? {
                payoutMethod: d.payoutMethod,
                bankAccountName: d.bankAccountName || agency.bankAccountName,
                bankAccountNumber: d.bankAccountNumber,
                bankName: d.bankName || agency.bankName,
                swiftCode: d.swiftCode || agency.swiftCode,
              }
            : {}),
        },
      });
    }

    // Also record a PartnerApplication if none exists for this agency
    const existingApp = await b2bPrisma.partnerApplication.findFirst({
      where: { agencyId: agency.id },
    });
    if (!existingApp) {
      await b2bPrisma.partnerApplication.create({
        data: {
          companyName: d.legalName,
          contactName: d.contactName,
          jobTitle: d.signatoryTitle,
          email,
          phone: d.phone,
          whatsapp: d.phone,
          website: d.website || null,
          country: d.country,
          city: d.city,
          businessType: 'Education Consultancy / Agency',
          registrationNumber: d.tradeLicenseNumber,
          annualStudentVolume: d.annualGoal ? `${d.annualGoal} students/year` : 'Active pipeline',
          targetDestinationsJson: JSON.stringify(
            d.recruitmentCountries
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          ),
          message: `Signed online B2B Cooperation Agreement (${d.serviceTrack}) directly on eduexpressint.com/b2b/agreement.`,
          status: 'PENDING',
          agencyId: agency.id,
        },
      });
    }

    const agrCount = await b2bPrisma.partnerAgreement.count();
    const agreementNo = `AGR-2027-${String(agrCount + 101).padStart(4, '0')}`;
    const signedAt = new Date();

    const agreement = await b2bPrisma.partnerAgreement.create({
      data: {
        agreementNo,
        agencyId: agency.id,
        version: '2027.1',
        legalName: d.legalName,
        ownerName: d.ownerName,
        contactName: d.contactName,
        address: `${d.address}, ${d.city}, ${d.country}`,
        recruitmentCountries: d.recruitmentCountries,
        territorialScope: 'Non-Exclusive Academic Recruitment',
        annualGoal: d.annualGoal ?? null,
        tradeLicenseNumber: d.tradeLicenseNumber,
        bankSnapshot,
        serviceTrack: d.serviceTrack,
        signedByName: d.signedByName,
        signatoryTitle: d.signatoryTitle,
        signatureDataUrl: d.signatureDataUrl || null,
        signedIp: ip,
        signedUserAgent: userAgent,
        signedAt,
        status: 'SUBMITTED',
      },
    });

    await b2bPrisma.activityLog.create({
      data: {
        agencyId: agency.id,
        actorName: d.signedByName,
        actorRole: 'ONLINE_APPLICANT',
        action: 'ONLINE_MOU_SIGNED',
        entityType: 'PartnerAgreement',
        entityId: agreement.id,
        summary: `Online B2B MOU ${agreementNo} e-signed by ${d.signedByName} (${d.legalName})`,
      },
    });

    // Mirror into main edxbd-prod Partnership CRM + send Telegram alert (best-effort)
    try {
      const partnership = await mainPrisma.partnership.create({
        data: {
          companyName: d.legalName,
          businessType: 'consultancy',
          businessRegistrationNumber: d.tradeLicenseNumber,
          website: d.website || null,
          yearsInBusiness: 1,
          contactPerson: d.contactName,
          email,
          phone: d.phone,
          address: d.address,
          city: d.city,
          state: d.city,
          country: d.country,
          postalCode: '0000',
          partnershipType: 'b2b_online_agreement',
          targetCountries: JSON.stringify(
            d.recruitmentCountries
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          ),
          currentClients: 0,
          monthlyTarget: Math.max(1, Math.round((d.annualGoal || 24) / 12)),
          experience: `Signed online MOU ${agreementNo} (${d.serviceTrack})`,
          investmentCapacity: 'custom-mou',
          expectedCommission: 'Signed B2B Agreement 2027.1',
          marketingChannels: JSON.stringify(['Online MOU Signing']),
          socialMediaPresence: JSON.stringify({}),
          localNetwork: d.recruitmentCountries,
          referralSources: JSON.stringify(['b2b_online_agreement']),
          documents: JSON.stringify({ agreementNo, agencyCode: agency.code }),
          motivation: `Online B2B Agreement ${agreementNo} e-signed by ${d.signedByName} (${d.signatoryTitle}).`,
          expectations: d.serviceTrack,
          additionalInfo: `Agency Code: ${agency.code} | License: ${d.tradeLicenseNumber}`,
          status: 'pending',
          priority: 'high',
          source: 'b2b_online_agreement',
          ipAddress: ip,
          userAgent,
          consentTimestamp: signedAt.toISOString(),
          consentPolicyVersion: '2027.1',
        },
        select: { id: true },
      });

      await Promise.allSettled([
        logActivityEvent({
          type: 'b2b_agreement_signed',
          actorName: d.signedByName,
          toValue: `${d.legalName} (${agreementNo})`,
          details: `Online MOU signed · Track: ${d.serviceTrack} · ${d.city}, ${d.country}`,
        }),
        notifyB2BPartnerAlert({
          id: partnership.id,
          companyName: `${d.legalName} [MOU ${agreementNo}]`,
          contactPerson: `${d.signedByName} (${d.signatoryTitle})`,
          phone: d.phone,
          email,
          city: d.city,
          country: d.country,
          serviceTrackLabel: `Signed Online MOU · ${d.serviceTrack}`,
          targetCountries: d.recruitmentCountries
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          monthlyTarget: Math.max(1, Math.round((d.annualGoal || 24) / 12)),
          priority: 'high',
        }),
      ]);
    } catch (mirrorErr) {
      console.error('Online agreement CRM mirror warning:', mirrorErr);
    }

    const token = signAgreementDownloadToken(agreementNo);
    const pdfUrl = `/api/b2b/agreement/${encodeURIComponent(agreementNo)}/pdf?token=${token}`;
    const whatsappConfirmUrl = `https://wa.me/${B2B_WHATSAPP_DIGITS}?text=${encodeURIComponent(
      `Hello EduExpress B2B Desk, I just signed our B2B Partner Agreement online (${agreementNo}) for ${d.legalName}. Please review and activate our Partner Portal login.`,
    )}`;

    return NextResponse.json(
      {
        ok: true,
        agreementNo,
        agencyCode: agency.code,
        signedAt: signedAt.toISOString(),
        pdfUrl,
        whatsappConfirmUrl,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('POST /api/b2b/agreement error:', err);
    return NextResponse.json(
      { error: 'Unable to execute agreement right now. Please retry or contact our B2B WhatsApp desk.' },
      { status: 500 },
    );
  }
}

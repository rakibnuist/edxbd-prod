import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';
import { computeEffectiveSheetStatus, serializeIssuedClearCost } from '@/lib/clear-cost-server';
import { logActivityEvent } from '@/lib/crm-operations';

const TOKEN_REGEX = /^[a-zA-Z0-9_-]{8,80}$/;

const acknowledgeSchema = z.object({
  sheetCode: z.string().regex(/^CCS-[A-Z0-9-]{4,40}$/i, 'Invalid ClearCost Sheet code.'),
  acknowledgedByName: z.string().trim().min(2, 'Please enter the full legal name.').max(120),
  acknowledgedRelation: z.enum(['Student', 'Father', 'Mother', 'Legal Guardian']),
  signatureDataUrl: z
    .string()
    .max(300_000)
    .refine(
      (val) => val === '' || val.startsWith('data:image/png;base64,'),
      'Invalid signature image format.',
    )
    .optional(),
  acceptedTerms: z.literal(true, {
    message: 'You must confirm that you have reviewed the ClearCost Sheet.',
  }),
});

function extractClientIp(request: NextRequest): string | null {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim().slice(0, 64) || null;
  const realIp = request.headers.get('x-real-ip');
  return realIp ? realIp.trim().slice(0, 64) : null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const rateLimit = await checkRateLimit(request, {
    name: 'public-clearcost-ack',
    maxRequests: 20,
    windowMs: 15 * 60 * 1000,
    persistent: false,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const { token } = await params;
    const cleanToken = (token || '').trim();
    if (!TOKEN_REGEX.test(cleanToken)) {
      return NextResponse.json({ error: 'Invalid tracking portal link.' }, { status: 404 });
    }

    const lead = await prisma.lead.findFirst({
      where: { publicToken: cleanToken, publicEnabled: true },
      select: { id: true, name: true, assignedEmployeeId: true },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Tracking portal not found.' }, { status: 404 });
    }

    const raw = await request.json();
    const parsed = acknowledgeSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid acknowledgment data.' },
        { status: 400 },
      );
    }

    const cleanCode = parsed.data.sheetCode.trim().toUpperCase();
    const sheet = await prisma.issuedClearCostSheet.findFirst({
      where: { leadId: lead.id, sheetCode: cleanCode },
    });
    if (!sheet) {
      return NextResponse.json({ error: 'ClearCost Sheet not found for this student file.' }, { status: 404 });
    }

    const currentStatus = computeEffectiveSheetStatus(sheet);
    if (currentStatus === 'ACKNOWLEDGED') {
      return NextResponse.json(
        { sheet: serializeIssuedClearCost(sheet), message: 'Already acknowledged.' },
        { status: 200 },
      );
    }
    if (currentStatus !== 'ISSUED') {
      return NextResponse.json(
        { error: `This ClearCost Sheet cannot be signed because its status is ${currentStatus}.` },
        { status: 409 },
      );
    }

    const ip = extractClientIp(request);
    const ua = (request.headers.get('user-agent') || '').slice(0, 240) || null;

    const updated = await prisma.issuedClearCostSheet.update({
      where: { id: sheet.id },
      data: {
        status: 'ACKNOWLEDGED',
        acknowledgedAt: new Date(),
        acknowledgedByName: parsed.data.acknowledgedByName.trim(),
        acknowledgedRelation: parsed.data.acknowledgedRelation,
        acknowledgedSignatureDataUrl: parsed.data.signatureDataUrl || null,
        acknowledgedIp: ip,
        acknowledgedUserAgent: ua,
      },
    });

    await logActivityEvent({
      type: 'clearcost_acknowledged',
      actorName: `${parsed.data.acknowledgedByName.trim()} (${parsed.data.acknowledgedRelation})`,
      employeeId: lead.assignedEmployeeId || null,
      leadId: lead.id,
      leadName: lead.name,
      fromValue: 'ISSUED',
      toValue: 'ACKNOWLEDGED',
      details: `Digitally acknowledged ClearCost Sheet ${updated.sheetCode} via Student Live Tracking Portal.`,
    });

    return NextResponse.json(
      { sheet: serializeIssuedClearCost(updated) },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    console.error('ClearCost acknowledge error:', err);
    return NextResponse.json({ error: 'Could not save ClearCost acknowledgment.' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { canAccessFinanceRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { logActivityEvent } from '@/lib/crm-operations';
import {
  DEFAULT_ASSET_CATEGORIES,
  computeAssetsPortfolio,
  dhakaCurrentDate,
  generateNextAssetCode,
  validateAssetPayload,
  type AssetCondition,
  type AssetDepreciationMethod,
  type AssetStatus,
  type FinanceAssetDto,
} from '@/lib/finance-logic';
import { jsonBodyErrorResponse, readLimitedJson } from '@/lib/request-body';
import prisma from '@/lib/prisma';

const NO_STORE = { 'Cache-Control': 'no-store, private' };

function mapAssetRow(r: {
  id: string;
  assetCode: string | null;
  name: string;
  category: string;
  purchaseDate: string;
  vendor: string | null;
  purchaseCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  depreciationMethod: string;
  quantity: number;
  location: string | null;
  assignedTo: string | null;
  employeeId: string | null;
  employee?: { name: string } | null;
  serialNumber: string | null;
  warrantyUntil: string | null;
  condition: string;
  status: string;
  disposedOn: string | null;
  disposalValue: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): FinanceAssetDto {
  return {
    id: r.id,
    assetCode: r.assetCode,
    name: r.name,
    category: r.category,
    purchaseDate: r.purchaseDate,
    vendor: r.vendor,
    purchaseCost: r.purchaseCost,
    salvageValue: r.salvageValue,
    usefulLifeMonths: r.usefulLifeMonths,
    depreciationMethod: (r.depreciationMethod === 'none' ? 'none' : 'straight_line') as AssetDepreciationMethod,
    quantity: r.quantity,
    location: r.location,
    assignedTo: r.employee?.name ?? r.assignedTo,
    employeeId: r.employeeId,
    employeeName: r.employee?.name ?? null,
    serialNumber: r.serialNumber,
    warrantyUntil: r.warrantyUntil,
    condition: r.condition as AssetCondition,
    status: r.status as AssetStatus,
    disposedOn: r.disposedOn,
    disposalValue: r.disposalValue,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  try {
    const admin = await verifyLiveAdminUser(request);
    if (!admin || !canAccessFinanceRole(admin.role)) {
      return NextResponse.json(
        { message: 'Unauthorized - Financial access required' },
        { status: 403, headers: NO_STORE },
      );
    }

    const raw = await prisma.financeAsset.findMany({
      include: { employee: { select: { name: true } } },
      orderBy: [{ status: 'asc' }, { purchaseDate: 'desc' }, { createdAt: 'desc' }],
    });

    const mapped = raw.map(mapAssetRow);
    const asOfDate = dhakaCurrentDate();
    const portfolio = computeAssetsPortfolio(mapped, asOfDate);

    const categorySet = new Set<string>([...DEFAULT_ASSET_CATEGORIES]);
    for (const r of mapped) {
      if (r.category) categorySet.add(r.category);
    }

    return NextResponse.json(
      {
        asOfDate,
        rows: portfolio.rows,
        summary: portfolio.summary,
        categories: Array.from(categorySet),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    console.error('Finance assets GET error:', err);
    return NextResponse.json({ error: 'Failed to load asset register' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await verifyLiveAdminUser(request);
    if (!admin || !canAccessFinanceRole(admin.role)) {
      return NextResponse.json(
        { message: 'Unauthorized - Financial access required' },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = await readLimitedJson(request, 24 * 1024);
    const parsed = validateAssetPayload(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json({ error: parsed.error || 'Invalid asset payload' }, { status: 400, headers: NO_STORE });
    }

    const data = { ...parsed.data };

    // Resolve employee custodian if provided
    if (data.employeeId) {
      const emp = await prisma.employee.findUnique({
        where: { id: data.employeeId },
        select: { id: true, name: true },
      });
      if (emp) {
        data.assignedTo = emp.name;
      } else {
        data.employeeId = null;
      }
    }

    // Generate unique asset code if blank
    if (!data.assetCode) {
      const existingCodes = await prisma.financeAsset.findMany({
        where: { assetCode: { not: null } },
        select: { assetCode: true },
      });
      data.assetCode = generateNextAssetCode(existingCodes.map((e) => e.assetCode));
    }

    const created = await prisma.financeAsset.create({
      data,
      include: { employee: { select: { name: true } } },
    });

    const totalCost = Math.round(created.purchaseCost * Math.max(1, created.quantity));

    // Optionally record matching cashbook expense entry when purchasing a new asset
    let linkedExpenseId: string | null = null;
    if (parsed.recordAsExpense && totalCost > 0) {
      const exp = await prisma.financeExpense.create({
        data: {
          date: created.purchaseDate,
          month: created.purchaseDate.slice(0, 7),
          category: 'Asset Purchase',
          paidTo: created.vendor || created.name,
          reference: created.assetCode,
          amount: totalCost,
          notes: `Long-term asset (${created.usefulLifeMonths}m useful life): ${created.name}${created.quantity > 1 ? ` x${created.quantity}` : ''}`,
          employeeId: created.employeeId,
        },
      });
      linkedExpenseId = exp.id;
    }

    await logActivityEvent({
      type: 'asset_recorded',
      actorName: admin.email,
      actorUserId: admin.userId,
      employeeId: created.employeeId,
      leadName: `${created.assetCode || ''} ${created.name}`.trim(),
      toValue: `৳${totalCost.toLocaleString()}`,
      details: `${created.category} · ${Math.round((created.usefulLifeMonths / 12) * 10) / 10} yr life`,
    });

    const mapped = mapAssetRow(created);
    const portfolio = computeAssetsPortfolio([mapped], dhakaCurrentDate());

    return NextResponse.json(
      {
        asset: portfolio.rows[0],
        linkedExpenseId,
      },
      { status: 201, headers: NO_STORE },
    );
  } catch (err) {
    const bodyError = jsonBodyErrorResponse(err);
    if (bodyError) return bodyError;
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'An asset with that Asset Code already exists.' }, { status: 409, headers: NO_STORE });
    }
    console.error('Finance assets POST error:', err);
    return NextResponse.json({ error: 'Failed to create asset record' }, { status: 500, headers: NO_STORE });
  }
}

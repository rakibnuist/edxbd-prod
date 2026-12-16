import { NextRequest, NextResponse } from 'next/server';
import { canAccessFinanceRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { logActivityEvent } from '@/lib/crm-operations';
import {
  computeAssetsPortfolio,
  dhakaCurrentDate,
  validateAssetPayload,
  type AssetCondition,
  type AssetDepreciationMethod,
  type AssetStatus,
  type FinanceAssetDto,
} from '@/lib/finance-logic';
import { jsonBodyErrorResponse, readLimitedJson } from '@/lib/request-body';
import prisma from '@/lib/prisma';

const NO_STORE = { 'Cache-Control': 'no-store, private' };

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await verifyLiveAdminUser(request);
    if (!admin || !canAccessFinanceRole(admin.role)) {
      return NextResponse.json(
        { message: 'Unauthorized - Financial access required' },
        { status: 403, headers: NO_STORE },
      );
    }

    const { id } = await params;
    const existing = await prisma.financeAsset.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Asset record not found.' }, { status: 404, headers: NO_STORE });
    }

    const body = await readLimitedJson(request, 24 * 1024);
    const merged: Record<string, unknown> = {
      assetCode: existing.assetCode,
      name: existing.name,
      category: existing.category,
      purchaseDate: existing.purchaseDate,
      vendor: existing.vendor,
      purchaseCost: existing.purchaseCost,
      salvageValue: existing.salvageValue,
      usefulLifeMonths: existing.usefulLifeMonths,
      depreciationMethod: existing.depreciationMethod,
      quantity: existing.quantity,
      location: existing.location,
      assignedTo: existing.assignedTo,
      employeeId: existing.employeeId,
      serialNumber: existing.serialNumber,
      warrantyUntil: existing.warrantyUntil,
      condition: existing.condition,
      status: existing.status,
      disposedOn: existing.disposedOn,
      disposalValue: existing.disposalValue,
      notes: existing.notes,
      ...body,
    };

    const parsed = validateAssetPayload(merged);
    if (parsed.error || !parsed.data) {
      return NextResponse.json({ error: parsed.error || 'Invalid asset update payload' }, { status: 400, headers: NO_STORE });
    }

    const data = { ...parsed.data };
    if (!data.assetCode) data.assetCode = existing.assetCode;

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

    const updated = await prisma.financeAsset.update({
      where: { id },
      data,
      include: { employee: { select: { name: true } } },
    });

    await logActivityEvent({
      type: 'asset_recorded',
      actorName: admin.email,
      actorUserId: admin.userId,
      employeeId: updated.employeeId,
      leadName: `${updated.assetCode || ''} ${updated.name}`.trim(),
      fromValue: existing.status,
      toValue: updated.status,
      details: `Updated ${updated.category} · ৳${Math.round(updated.purchaseCost * updated.quantity).toLocaleString()}`,
    });

    const dto: FinanceAssetDto = {
      id: updated.id,
      assetCode: updated.assetCode,
      name: updated.name,
      category: updated.category,
      purchaseDate: updated.purchaseDate,
      vendor: updated.vendor,
      purchaseCost: updated.purchaseCost,
      salvageValue: updated.salvageValue,
      usefulLifeMonths: updated.usefulLifeMonths,
      depreciationMethod: (updated.depreciationMethod === 'none' ? 'none' : 'straight_line') as AssetDepreciationMethod,
      quantity: updated.quantity,
      location: updated.location,
      assignedTo: updated.employee?.name ?? updated.assignedTo,
      employeeId: updated.employeeId,
      employeeName: updated.employee?.name ?? null,
      serialNumber: updated.serialNumber,
      warrantyUntil: updated.warrantyUntil,
      condition: updated.condition as AssetCondition,
      status: updated.status as AssetStatus,
      disposedOn: updated.disposedOn,
      disposalValue: updated.disposalValue,
      notes: updated.notes,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };

    const portfolio = computeAssetsPortfolio([dto], dhakaCurrentDate());
    return NextResponse.json({ asset: portfolio.rows[0] }, { headers: NO_STORE });
  } catch (err) {
    const bodyError = jsonBodyErrorResponse(err);
    if (bodyError) return bodyError;
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'An asset with that Asset Code already exists.' }, { status: 409, headers: NO_STORE });
    }
    console.error('Finance assets PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update asset record' }, { status: 500, headers: NO_STORE });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await verifyLiveAdminUser(request);
    if (!admin || !canAccessFinanceRole(admin.role)) {
      return NextResponse.json(
        { message: 'Unauthorized - Financial access required' },
        { status: 403, headers: NO_STORE },
      );
    }

    const { id } = await params;
    const existing = await prisma.financeAsset.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Asset record not found.' }, { status: 404, headers: NO_STORE });
    }

    await prisma.financeAsset.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id }, { headers: NO_STORE });
  } catch (err) {
    console.error('Finance assets DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete asset record' }, { status: 500, headers: NO_STORE });
  }
}

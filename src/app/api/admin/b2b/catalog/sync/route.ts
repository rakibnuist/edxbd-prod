import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { syncMainCatalogToB2BPortal } from '@/lib/b2b-portal/catalog-sync';

export async function POST(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const report = await syncMainCatalogToB2BPortal();
    return NextResponse.json({ ok: true, ...report });
  } catch (err) {
    console.error('POST /api/admin/b2b/catalog/sync error:', err);
    return NextResponse.json({ error: 'Failed to sync catalog into B2B Portal' }, { status: 500 });
  }
}

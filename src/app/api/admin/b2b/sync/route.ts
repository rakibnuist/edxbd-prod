import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { reconcileAllB2BAgentsWithPortal } from '@/lib/b2b-alignment';
import { logActivityEvent } from '@/lib/crm-operations';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const result = await reconcileAllB2BAgentsWithPortal(admin.email, {
      sendAgreementForNewlyProvisioned: true,
    });

    await logActivityEvent({
      type: 'b2b_portal_sync',
      actorName: admin.email,
      toValue: 'B2B Partner Portal',
      details: `Aligned CRM agent list with B2B Portal: +${result.mirroredApplications} mirrored apps, +${result.provisionedAgencies} provisioned agencies, ${result.syncedAgencyStatuses} synced statuses, +${result.mirroredAgenciesToCrm} agencies mirrored to CRM`,
    }).catch(() => undefined);

    return NextResponse.json(
      { ok: true, ...result },
      { headers: { 'Cache-Control': 'no-store, private' } },
    );
  } catch (err) {
    console.error('POST /api/admin/b2b/sync error:', err);
    return NextResponse.json({ error: 'Failed to align B2B agent list with B2B Portal' }, { status: 500 });
  }
}

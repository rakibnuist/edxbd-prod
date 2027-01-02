import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { getAlignedB2BAgentWorkspace } from '@/lib/b2b-alignment';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const workspace = await getAlignedB2BAgentWorkspace();
    return NextResponse.json(workspace, {
      headers: { 'Cache-Control': 'no-store, private' },
    });
  } catch (err) {
    console.error('GET /api/admin/b2b error:', err);
    return NextResponse.json({ error: 'Failed to load B2B desk data' }, { status: 500 });
  }
}

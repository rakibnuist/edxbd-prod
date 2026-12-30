import { prisma } from './prisma';

export async function logActivity(params: {
  agencyId?: string | null;
  userId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        agencyId: params.agencyId ?? null,
        userId: params.userId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
      },
    });
  } catch {
    // Audit logging must never block primary mutations
  }
}

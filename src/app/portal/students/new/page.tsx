import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalNewStudentClient } from '@/components/portal/PortalNewStudentClient';

export const dynamic = 'force-dynamic';

export default async function PortalNewStudentPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string; university?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const sp = await searchParams;
  let preselectedCourse: {
    programId: string;
    universityId: string;
    programName: string;
    universityName: string;
    level: string;
  } | null = null;

  if (sp.program) {
    const prog = await prisma.program.findUnique({
      where: { id: sp.program },
      include: { university: { select: { id: true, name: true } } },
    });
    if (prog) {
      preselectedCourse = {
        programId: prog.id,
        universityId: prog.university.id,
        programName: prog.name,
        universityName: prog.university.name,
        level: prog.level,
      };
    }
  }

  return <PortalNewStudentClient user={user} preselectedCourse={preselectedCourse} />;
}

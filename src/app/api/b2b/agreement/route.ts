import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'B2B Partner Agreements are issued exclusively through the EduExpress Partner Portal after application approval. Please submit your agency inquiry at /b2b#b2b-inquiry first.',
      applyUrl: '/b2b#b2b-inquiry',
      portalLoginUrl: 'https://portal.eduexpressint.com/login',
    },
    { status: 403 },
  );
}

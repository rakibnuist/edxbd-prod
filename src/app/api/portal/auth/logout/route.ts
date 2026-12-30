import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/b2b-portal/auth';

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

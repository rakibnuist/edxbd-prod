import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/b2b-portal/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}

import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, revokeAdminSession } from '@/lib/admin/auth';
import { clearSessionCookie as clearStandardCookie } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await revokeAdminSession(request);
  } catch (error) {
    console.error('Admin logout error:', error);
  }
  const response = NextResponse.json({ authenticated: false });
  clearSessionCookie(response);
  clearStandardCookie(response);
  return response;
}

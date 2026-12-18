import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { clearSessionCookie, getSessionUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const user = await getSessionUser();
  if (user?.sessionId) {
    await prisma.userSession
      .update({
        where: { id: user.sessionId },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  const response = NextResponse.json({ ok: true, message: 'Logged out successfully.' });
  clearSessionCookie(response);
  return response;
}

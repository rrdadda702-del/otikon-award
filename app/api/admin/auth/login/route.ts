import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  authenticateAdminLogin,
} from '@/lib/admin/auth';
import {
  attachSessionCookie as attachStandardCookie,
  createUserSession,
} from '@/lib/auth';
import { adminLoginSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide a valid username/email and password.' },
        { status: 400 }
      );
    }

    const result = await authenticateAdminLogin({
      identifier: parsed.data.identifier,
      password: parsed.data.password,
      request,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const standardSession = await createUserSession(
      result.user.id,
      request.headers.get('user-agent')
    );

    const response = NextResponse.json({
      authenticated: true,
      user: result.user,
    });
    attachSessionCookie(response, result.rawToken, result.expiresAt);
    attachStandardCookie(response, standardSession.signedCookie, standardSession.expiresAt);
    return response;
  } catch (error) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      { error: 'Authentication service is temporarily unavailable.' },
      { status: 500 }
    );
  }
}

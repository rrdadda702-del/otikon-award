import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/crypto';
import { attachSessionCookie, createUserSession } from '@/lib/auth';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { logError, logInfo, logWarn } from '@/lib/logger';

export const runtime = 'nodejs';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const clientIp = getClientIdentifier(request);
  const rl = await checkRateLimit(`login:${clientIp}`, 25, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid credentials' }, { status: 400 });
    }

    const { identifier, password } = parsed.data;
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { username: { equals: identifier, mode: 'insensitive' } }],
        deletedAt: null,
      },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'Invalid username/email or password.' }, { status: 401 });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: 'Account temporarily locked due to repeated failed attempts. Try again later.' },
        { status: 423 }
      );
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      logWarn('auth.login_failed', { userId: user.id, attempts: nextAttempts });
      return NextResponse.json({ error: 'Invalid username/email or password.' }, { status: 401 });
    }

    if (user.suspendedAt) {
      return NextResponse.json(
        { error: `This account has been suspended${user.suspensionReason ? `: ${user.suspensionReason}` : '.'}` },
        { status: 403 }
      );
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          error: 'Please verify your email address before logging in.',
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
        },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const session = await createUserSession(user.id, request.headers.get('user-agent'));
    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        emailVerified: true,
        profile: user.profile,
      },
    });
    attachSessionCookie(response, session.signedCookie, session.expiresAt);
    logInfo('auth.login_success', { userId: user.id, role: user.role });
    return response;
  } catch (err) {
    logError('auth.login_error', err);
    return NextResponse.json({ error: 'Unable to log in right now.' }, { status: 500 });
  }
}

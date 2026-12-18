import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateToken, hashToken } from '@/lib/crypto';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { sendTransactionalEmail } from '@/lib/email';
import { logError } from '@/lib/logger';
import { getSiteUrl } from '@/lib/utils';

export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const rl = await checkRateLimit(`forgot:${getClientIdentifier(request)}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many password reset requests. Please try again later.' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, username: true, email: true, deletedAt: true, suspendedAt: true },
    });

    let devToken: string | undefined;

    if (user && !user.deletedAt && !user.suspendedAt) {
      const rawToken = generateToken(32);
      await prisma.verificationToken.create({
        data: {
          userId: user.id,
          purpose: 'PASSWORD_RESET',
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const siteUrl = getSiteUrl();
      const resetUrl = `${siteUrl}/reset-password?token=${rawToken}`;

      await sendTransactionalEmail({
        to: user.email,
        subject: 'OTIKON AWARD 2026 — Password Reset Request',
        text: `Hello ${user.username},\n\nReset your password within 1 hour using:\n${resetUrl}\n\nReset token: ${rawToken}`,
        tokenPurpose: 'PASSWORD_RESET',
      });

      if (process.env.NODE_ENV !== 'production') {
        devToken = rawToken;
      }
    }

    return NextResponse.json({
      message: 'If an account matches that email, a password reset link has been sent.',
      ...(devToken ? { devResetToken: devToken } : {}),
    });
  } catch (err) {
    logError('auth.forgot_password_error', err);
    return NextResponse.json({ error: 'Unable to process password reset request.' }, { status: 500 });
  }
}

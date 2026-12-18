import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateToken, hashToken } from '@/lib/crypto';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { sendTransactionalEmail } from '@/lib/email';
import { logError, logInfo } from '@/lib/logger';
import { getSiteUrl } from '@/lib/utils';

export const runtime = 'nodejs';

const verifySchema = z.object({
  token: z.string().min(16).optional(),
  resend: z.boolean().optional(),
  email: z.string().email().toLowerCase().optional(),
});

export async function POST(request: NextRequest) {
  const rl = await checkRateLimit(`verify:${getClientIdentifier(request)}`, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many verification requests. Please wait.' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid verification request.' }, { status: 400 });
    }

    if (parsed.data.resend && parsed.data.email) {
      const user = await prisma.user.findUnique({
        where: { email: parsed.data.email },
        select: { id: true, username: true, email: true, emailVerifiedAt: true, deletedAt: true },
      });

      if (user && !user.deletedAt && !user.emailVerifiedAt) {
        const rawToken = generateToken(32);
        await prisma.verificationToken.create({
          data: {
            userId: user.id,
            purpose: 'EMAIL_VERIFICATION',
            tokenHash: hashToken(rawToken),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        const siteUrl = getSiteUrl();
        const verifyUrl = `${siteUrl}/verify-email?token=${rawToken}`;
        await sendTransactionalEmail({
          to: user.email,
          subject: 'OTIKON AWARD 2026 — Email Verification',
          text: `Verify your account here: ${verifyUrl}\nToken: ${rawToken}`,
          tokenPurpose: 'EMAIL_VERIFICATION',
        });
      }

      return NextResponse.json({
        message: 'If an unverified account exists for that email, a fresh verification link has been sent.',
      });
    }

    if (!parsed.data.token) {
      return NextResponse.json({ error: 'Verification token is required.' }, { status: 400 });
    }

    const tokenHash = hashToken(parsed.data.token);
    const record = await prisma.verificationToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, username: true, emailVerifiedAt: true, deletedAt: true } } },
    });

    if (!record || record.purpose !== 'EMAIL_VERIFICATION' || record.usedAt || record.expiresAt <= new Date()) {
      return NextResponse.json({ error: 'Verification link is invalid or has expired.' }, { status: 400 });
    }

    if (record.user.deletedAt) {
      return NextResponse.json({ error: 'Account no longer exists.' }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: record.user.emailVerifiedAt || new Date() },
      }),
      prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    logInfo('auth.email_verified', { userId: record.userId });
    return NextResponse.json({
      message: 'Email verified successfully. Your account is now active and you can log in.',
      verified: true,
    });
  } catch (err) {
    logError('auth.verify_error', err);
    return NextResponse.json({ error: 'Unable to verify email.' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { generateToken, hashPassword, hashToken } from '@/lib/crypto';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { getSiteUrl } from '@/lib/utils';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { sendTransactionalEmail } from '@/lib/email';
import { logError, logInfo } from '@/lib/logger';

export const runtime = 'nodejs';

const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(24, 'Username must be at most 24 characters')
      .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must agree to the Terms of Service and Privacy Policy' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const clientIp = getClientIdentifier(request);
  const rl = await checkRateLimit(`register:${clientIp}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const { username, email, password } = parsed.data;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username: { equals: username, mode: 'insensitive' } }],
      },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.email === email
              ? 'An account with this email already exists.'
              : 'This username is already taken.',
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const rawToken = generateToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username,
          email,
          passwordHash,
          termsAcceptedAt: new Date(),
          role: 'USER',
        },
      });

      await tx.userProfile.create({
        data: {
          userId: created.id,
          displayName: username,
        },
      });

      await tx.verificationToken.create({
        data: {
          userId: created.id,
          purpose: 'EMAIL_VERIFICATION',
          tokenHash,
          expiresAt,
        },
      });

      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      await tx.analyticsDaily.upsert({
        where: { date: today },
        create: { date: today, registrations: 1 },
        update: { registrations: { increment: 1 } },
      });

      return created;
    });

    const siteUrl = getSiteUrl();
    const verifyUrl = `${siteUrl}/verify-email?token=${rawToken}`;

    await sendTransactionalEmail({
      to: email,
      subject: 'Verify your OTIKON AWARD 2026 account',
      text: `Welcome to OTIKON AWARD 2026, ${username}!\n\nVerify your email address using this link (expires in 24 hours):\n${verifyUrl}\n\nVerification token: ${rawToken}`,
      html: `<p>Welcome to <strong>OTIKON AWARD 2026</strong>, ${username}!</p><p>Please verify your email address to activate community nominations and public voting:</p><p><a href="${verifyUrl}">Verify Email Address</a></p>`,
      tokenPurpose: 'EMAIL_VERIFICATION',
    });

    logInfo('auth.register', { userId: user.id, username });

    return NextResponse.json(
      {
        message: 'Registration successful. Please verify your email address to activate your account.',
        user: { id: user.id, username: user.username },
        ...(process.env.NODE_ENV !== 'production' ? { devVerificationToken: rawToken, devVerifyUrl: verifyUrl } : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    logError('auth.register_error', err);
    return NextResponse.json({ error: 'Unable to complete registration right now.' }, { status: 500 });
  }
}

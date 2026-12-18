import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, hashToken } from '@/lib/crypto';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { logError, logInfo } from '@/lib/logger';

export const runtime = 'nodejs';

const resetSchema = z
  .object({
    token: z.string().min(16),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/[0-9]/, 'Password must include a number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  try {
    const body = await request.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid password reset input' }, { status: 400 });
    }

    const tokenHash = hashToken(parsed.data.token);
    const record = await prisma.verificationToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, purpose: true, usedAt: true, expiresAt: true },
    });

    if (!record || record.purpose !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt <= new Date()) {
      return NextResponse.json({ error: 'Password reset link is invalid or expired.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
      }),
      prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    logInfo('auth.password_reset', { userId: record.userId });
    return NextResponse.json({ message: 'Password updated successfully. You may now log in.' });
  } catch (err) {
    logError('auth.reset_password_error', err);
    return NextResponse.json({ error: 'Unable to reset password.' }, { status: 500 });
  }
}

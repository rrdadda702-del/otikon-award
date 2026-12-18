import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { username: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
      suspendedAt: true,
      suspensionReason: true,
      createdAt: true,
      _count: { select: { votes: true, suggestions: true } },
    },
  });

  return NextResponse.json({ users });
}

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  action: z.enum(['SUSPEND', 'UNSUSPEND', 'VERIFY_EMAIL', 'SET_ROLE']),
  reason: z.string().max(250).optional(),
  role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']).optional(),
});

export async function PATCH(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid user management payload' }, { status: 400 });
  }

  const { userId, action, reason, role } = parsed.data;
  if (userId === auth.user.id && action === 'SUSPEND') {
    return NextResponse.json({ error: 'You cannot suspend your own administrator account.' }, { status: 400 });
  }

  if (action === 'SET_ROLE') {
    if (auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Only SUPER_ADMIN can change user roles.' }, { status: 403 });
    }
    if (!role) return NextResponse.json({ error: 'Target role required.' }, { status: 400 });
    const updated = await prisma.user.update({ where: { id: userId }, data: { role }, select: { id: true, username: true, role: true } });
    await recordAdminAuditLog(auth.user.id, 'USER_ROLE_UPDATED', 'USER', userId, { role });
    return NextResponse.json({ user: updated });
  }

  if (action === 'SUSPEND') {
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: { suspendedAt: new Date(), suspensionReason: reason || 'Suspended by administrator' },
        select: { id: true, username: true, suspendedAt: true },
      });
      await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      return u;
    });
    await recordAdminAuditLog(auth.user.id, 'USER_SUSPENDED', 'USER', userId, { reason });
    return NextResponse.json({ user: updated });
  }

  if (action === 'UNSUSPEND') {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { suspendedAt: null, suspensionReason: null },
      select: { id: true, username: true, suspendedAt: true },
    });
    await recordAdminAuditLog(auth.user.id, 'USER_UNSUSPENDED', 'USER', userId);
    return NextResponse.json({ user: updated });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
    select: { id: true, username: true, emailVerifiedAt: true },
  });
  await recordAdminAuditLog(auth.user.id, 'USER_MANUALLY_VERIFIED', 'USER', userId);
  return NextResponse.json({ user: updated });
}

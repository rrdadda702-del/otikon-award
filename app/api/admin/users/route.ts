import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { createAdminUserSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET() {
  const guard = await requireAdminApi('admins:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const admins = await prisma.user.findMany({
    where: {
      deletedAt: null,
      role: { in: ['ADMIN', 'SUPER_ADMIN'] },
    },
    orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      suspendedAt: true,
      suspensionReason: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      createdAt: true,
      profile: { select: { displayName: true } },
    },
  });

  return NextResponse.json({ admins });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('admins:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createAdminUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: parsed.data.email, mode: 'insensitive' } },
        { username: { equals: parsed.data.username, mode: 'insensitive' } },
      ],
    },
  });
  if (existing) {
    return NextResponse.json(
      { error: 'An account with this email or username already exists.' },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const { ipAddress, userAgent } = extractRequestMeta(request);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: parsed.data.email.toLowerCase(),
        username: parsed.data.username,
        passwordHash,
        role: parsed.data.role,
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
        profile: {
          create: { displayName: parsed.data.displayName || parsed.data.username },
        },
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ADMIN_USER_CREATE',
        entityType: 'USER',
        entityId: user.id,
        summary: `Created ${user.role} account ${user.username}.`,
        after: { id: user.id, username: user.username, role: user.role },
        ipAddress,
        userAgent,
      },
      tx
    );

    return user;
  });

  return NextResponse.json({ admin: created }, { status: 201 });
}

const patchAdminSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['ADMIN', 'SUPER_ADMIN']).optional(),
  suspended: z.boolean().optional(),
  suspensionReason: z.string().trim().max(400).nullable().optional(),
  unlock: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const guard = await requireAdminApi('admins:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = patchAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  if (parsed.data.userId === guard.auth.user.id && (parsed.data.suspended || parsed.data.role === 'ADMIN')) {
    return NextResponse.json(
      { error: 'You cannot suspend or demote your own active Super Admin account.' },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!target || target.deletedAt) {
    return NextResponse.json({ error: 'Administrator not found.' }, { status: 404 });
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.user.update({
      where: { id: target.id },
      data: {
        role: parsed.data.role ?? target.role,
        suspendedAt:
          parsed.data.suspended === undefined
            ? target.suspendedAt
            : parsed.data.suspended
              ? new Date()
              : null,
        suspensionReason:
          parsed.data.suspended === false
            ? null
            : parsed.data.suspensionReason !== undefined
              ? parsed.data.suspensionReason
              : target.suspensionReason,
        ...(parsed.data.unlock ? { failedLoginAttempts: 0, lockedUntil: null } : {}),
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        suspendedAt: true,
        suspensionReason: true,
      },
    });

    if (parsed.data.suspended) {
      await tx.userSession.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ADMIN_USER_UPDATE',
        entityType: 'USER',
        entityId: target.id,
        summary: `Updated admin ${target.username}`,
        before: { role: target.role, suspendedAt: target.suspendedAt },
        after: { role: next.role, suspendedAt: next.suspendedAt },
        ipAddress,
        userAgent,
      },
      tx
    );

    return next;
  });

  return NextResponse.json({ admin: updated });
}

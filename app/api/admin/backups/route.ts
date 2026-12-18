import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasPermission, requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { createDatabaseBackup, getPrivateBackupDir } from '@/lib/admin/backup';
import { backupScheduleSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET() {
  const guard = await requireAdminApi('backups:read');
  if (guard.errorResponse) return guard.errorResponse;

  const [backups, scheduleSetting] = await Promise.all([
    prisma.databaseBackup.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        creator: { select: { id: true, username: true, role: true } },
      },
    }),
    prisma.siteSetting.findUnique({ where: { key: 'backup_schedule' } }),
  ]);

  return NextResponse.json({
    backups,
    schedule: scheduleSetting?.value || {
      enabled: false,
      intervalHours: 24,
      retentionCount: 14,
      includePgDump: true,
    },
    storageNotice: 'Backups are stored in a private directory outside the public web root.',
    backupDirectoryConfigured: Boolean(getPrivateBackupDir()),
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const { ipAddress, userAgent } = extractRequestMeta(request);

  if (body?.action === 'UPDATE_SCHEDULE') {
    const guard = await requireAdminApi('backups:schedule');
    if (guard.errorResponse) return guard.errorResponse;

    const parsed = backupScheduleSchema.safeParse(body.schedule ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid schedule configuration.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await prisma.siteSetting.findUnique({ where: { key: 'backup_schedule' } });
    const nextValue = {
      ...((existing?.value as Record<string, unknown>) || {}),
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };

    await prisma.$transaction(async (tx) => {
      await tx.siteSetting.upsert({
        where: { key: 'backup_schedule' },
        create: {
          key: 'backup_schedule',
          value: nextValue,
          updatedBy: guard.auth.user.id,
        },
        update: {
          value: nextValue,
          updatedBy: guard.auth.user.id,
        },
      });

      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'BACKUP_SCHEDULE_UPDATE',
          entityType: 'DATABASE_BACKUP',
          entityId: 'backup_schedule',
          summary: `Updated backup schedule (enabled=${parsed.data.enabled}, every ${parsed.data.intervalHours}h).`,
          before: existing?.value || null,
          after: nextValue,
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    return NextResponse.json({ schedule: nextValue });
  }

  const guard = await requireAdminApi('backups:create');
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const includePgDump = body?.includePgDump !== false;
    const backup = await createDatabaseBackup({
      backupType: 'MANUAL',
      createdBy: guard.auth.user.id,
      includePgDump,
      ipAddress,
      userAgent,
    });

    return NextResponse.json(
      {
        backup,
        canRestore: hasPermission(guard.auth.user.role, 'backups:restore'),
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Backup creation failed.' },
      { status: 500 }
    );
  }
}

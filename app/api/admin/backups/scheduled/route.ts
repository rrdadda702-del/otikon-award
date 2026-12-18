import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession, hasPermission } from '@/lib/admin/auth';
import { extractRequestMeta } from '@/lib/admin/audit';
import { createDatabaseBackup } from '@/lib/admin/backup';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const cronSecret = process.env.BACKUP_CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  const cronAuthorized =
    Boolean(cronSecret && cronSecret.length >= 16) &&
    authHeader === `Bearer ${cronSecret}`;

  let adminId: string | null = null;
  if (!cronAuthorized) {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }
    if (!hasPermission(session.user.role, 'backups:schedule')) {
      return NextResponse.json({ error: 'Super Admin permission required.' }, { status: 403 });
    }
    adminId = session.user.id;
  }

  const setting = await prisma.siteSetting.findUnique({ where: { key: 'backup_schedule' } });
  const config = (setting?.value || {}) as { enabled?: boolean; includePgDump?: boolean };

  const { ipAddress, userAgent } = extractRequestMeta(request);
  const backup = await createDatabaseBackup({
    backupType: 'SCHEDULED',
    createdBy: adminId,
    includePgDump: config.includePgDump ?? true,
    ipAddress,
    userAgent,
  });

  await prisma.siteSetting.upsert({
    where: { key: 'backup_schedule' },
    create: {
      key: 'backup_schedule',
      value: {
        ...config,
        lastRunAt: new Date().toISOString(),
        lastBackupId: backup.id,
      },
      updatedBy: adminId,
    },
    update: {
      value: {
        ...config,
        lastRunAt: new Date().toISOString(),
        lastBackupId: backup.id,
      },
      updatedBy: adminId,
    },
  });

  return NextResponse.json({ backup }, { status: 201 });
}

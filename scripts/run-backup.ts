import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../lib/prisma';
import { createDatabaseBackup, getPrivateBackupDir, resolveSafeBackupFile } from '../lib/admin/backup';

async function main() {
  const setting = await prisma.siteSetting.findUnique({ where: { key: 'backup_schedule' } });
  const config = (setting?.value || {}) as {
    enabled?: boolean;
    retentionCount?: number;
    includePgDump?: boolean;
  };

  const force = process.argv.includes('--force');
  if (!force && config.enabled === false) {
    console.log('Scheduled backups are disabled in SiteSetting (backup_schedule). Pass --force to override.');
    return;
  }

  const backup = await createDatabaseBackup({
    backupType: 'SCHEDULED',
    includePgDump: config.includePgDump ?? true,
  });
  console.log(`Scheduled backup completed: ${backup.filename} (${backup.sizeBytes} bytes, sha256=${backup.checksumSha256})`);

  await prisma.siteSetting.upsert({
    where: { key: 'backup_schedule' },
    create: {
      key: 'backup_schedule',
      value: {
        ...config,
        enabled: config.enabled ?? true,
        lastRunAt: new Date().toISOString(),
        lastBackupId: backup.id,
      },
    },
    update: {
      value: {
        ...config,
        lastRunAt: new Date().toISOString(),
        lastBackupId: backup.id,
      },
    },
  });

  // Optional retention pruning of old SCHEDULED backups only (never delete MANUAL or PRE_RESTORE backups automatically)
  const retention = Math.max(1, Number(config.retentionCount || 14));
  const scheduled = await prisma.databaseBackup.findMany({
    where: { backupType: 'SCHEDULED', status: { in: ['COMPLETED', 'VERIFIED'] } },
    orderBy: { createdAt: 'desc' },
    skip: retention,
  });

  for (const old of scheduled) {
    try {
      const jsonPath = resolveSafeBackupFile(old.filename);
      await fs.unlink(jsonPath).catch(() => {});
      const sqlPath = path.join(getPrivateBackupDir(), old.filename.replace(/\.json$/, '.sql'));
      await fs.unlink(sqlPath).catch(() => {});
      await prisma.databaseBackup.delete({ where: { id: old.id } });
      console.log(`Pruned expired scheduled backup: ${old.filename}`);
    } catch {
      // ignore pruning error
    }
  }
}

main()
  .catch((error) => {
    console.error('Scheduled backup failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

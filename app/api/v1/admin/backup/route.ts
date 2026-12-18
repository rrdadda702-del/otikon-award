import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { storeObject } from '@/lib/storage';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const [editions, categories, nominations, votes, voteAuditLogs, adminAuditLogs, animeCount, charCount] =
    await Promise.all([
      prisma.awardEdition.findMany(),
      prisma.awardCategory.findMany(),
      prisma.nomination.findMany(),
      prisma.vote.findMany({ select: { id: true, categoryId: true, nominationId: true, createdAt: true, updatedAt: true } }),
      prisma.voteAuditLog.findMany(),
      prisma.adminAuditLog.findMany({ take: 500, orderBy: { createdAt: 'desc' } }),
      prisma.anime.count(),
      prisma.character.count(),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: auth.user.username,
    counts: { animeCount, charCount, categories: categories.length, nominations: nominations.length, votes: votes.length },
    editions,
    categories,
    nominations,
    votes,
    voteAuditLogs,
    adminAuditLogs,
  };

  const key = `backups/otikon-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const saved = await storeObject(key, JSON.stringify(payload, null, 2), 'application/json');

  await recordAdminAuditLog(auth.user.id, 'DATABASE_BACKUP_EXPORTED', 'SYSTEM', key, {
    driver: saved.driver,
  });

  return NextResponse.json({
    ok: true,
    key,
    driver: saved.driver,
    counts: payload.counts,
  });
}

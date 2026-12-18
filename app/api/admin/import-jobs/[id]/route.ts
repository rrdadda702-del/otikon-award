import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { persistSingleAniListRecord } from '@/lib/admin/import';
import type { Anime as AniListAnime } from '@/lib/anilist';

export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('import:run');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const job = await prisma.importJob.findUnique({
    where: { id },
    include: {
      records: {
        orderBy: [{ conflictFlag: 'desc' }, { importedAt: 'desc' }],
        take: 250,
        include: {
          anime: {
            select: {
              id: true,
              aniListId: true,
              malId: true,
              titleEnglish: true,
              titleRomaji: true,
              coverImageUrl: true,
              verificationStatus: true,
              eligibility: { select: { status: true } },
            },
          },
        },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Import job not found.' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('import:run');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const job = await prisma.importJob.findUnique({
    where: { id },
    include: {
      records: {
        where: {
          OR: [{ animeId: null }, { conflictFlag: true }],
        },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Import job not found.' }, { status: 404 });
  }

  const targetRecords = job.records.filter(
    (r) => r.animeId === null || (r.conflictReason || '').startsWith('IMPORT_ERROR:')
  );

  if (targetRecords.length === 0) {
    return NextResponse.json({
      retriedCount: 0,
      succeededCount: 0,
      remainingErrors: 0,
      message: 'No failed records require retrying for this job.',
    });
  }

  let succeededCount = 0;
  let remainingErrors = 0;
  const newFailures: { aniListId: number; error: string }[] = [];

  for (const rec of targetRecords) {
    const raw = rec.rawData as unknown as AniListAnime;
    try {
      await prisma.$transaction((tx) => persistSingleAniListRecord(raw, job.id, tx));
      succeededCount++;
    } catch (err) {
      remainingErrors++;
      newFailures.push({
        aniListId: raw.id,
        error: err instanceof Error ? err.message : 'Retry failed',
      });
    }
  }

  const updatedJob = await prisma.importJob.update({
    where: { id: job.id },
    data: {
      errorCount: remainingErrors,
      status: remainingErrors === 0 ? 'COMPLETED' : 'PARTIAL_FAILURE',
      errorLog: newFailures.length > 0 ? JSON.stringify(newFailures) : null,
      completedAt: new Date(),
    },
  });

  const { ipAddress, userAgent } = extractRequestMeta(request);
  await recordAuditLog({
    adminId: guard.auth.user.id,
    action: 'IMPORT_RETRY',
    entityType: 'IMPORT_JOB',
    entityId: job.id,
    summary: `Retried ${targetRecords.length} failed records on job ${job.id}: ${succeededCount} succeeded, ${remainingErrors} remaining errors.`,
    after: {
      status: updatedJob.status,
      succeededCount,
      remainingErrors,
    },
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    retriedCount: targetRecords.length,
    succeededCount,
    remainingErrors,
    job: updatedJob,
  });
}

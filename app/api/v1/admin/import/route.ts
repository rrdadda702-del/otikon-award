import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { enqueueImportJob } from '@/lib/queue';
import { runAnimeImportJob } from '@/lib/importer';
import { logError } from '@/lib/logger';

export const runtime = 'nodejs';

const importSchema = z.object({
  mode: z.enum(['seasonal', 'movies', 'ova_ona', 'specials', 'continuing', 'full_2026', 'year', 'delayed']).default('seasonal'),
  season: z.enum(['WINTER', 'SPRING', 'SUMMER', 'FALL', '']).optional(),
  format: z.enum(['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC', '']).optional(),
  maxPages: z.number().int().min(1).max(15).default(2),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid import parameters' }, { status: 400 });
    }

    const { mode, season, format, maxPages } = parsed.data;
    const jobRow = await prisma.importJob.create({
      data: {
        source: 'AniList GraphQL API',
        mode,
        season: season || null,
        format: format || null,
        requestedPages: maxPages,
        pagesScanned: 0,
        sourceTotal: 0,
        importedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        status: 'QUEUED',
      },
    });

    await recordAdminAuditLog(auth.user.id, 'IMPORT_TRIGGERED', 'IMPORT_JOB', jobRow.id, {
      mode,
      season,
      format,
      maxPages,
    });

    const queueRes = await enqueueImportJob({
      importJobId: jobRow.id,
      mode: mode === 'year' || mode === 'delayed' ? 'seasonal' : mode,
      season: season || undefined,
      format: format || undefined,
      maxPages,
      adminId: auth.user.id,
    });

    if (queueRes.queued) {
      return NextResponse.json({
        queued: true,
        driver: 'bullmq',
        job: jobRow,
      });
    }

    const completedJob = await runAnimeImportJob({
      mode,
      season: season || undefined,
      format: format || undefined,
      maxPages,
      includeRichDetails: true,
      existingJobId: jobRow.id,
    });

    return NextResponse.json({
      queued: false,
      driver: 'inline',
      job: completedJob,
    });
  } catch (err) {
    logError('admin.import_failed', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Import job failed' },
      { status: 500 }
    );
  }
}

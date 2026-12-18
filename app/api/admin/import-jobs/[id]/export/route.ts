import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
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
        orderBy: { importedAt: 'asc' },
        include: {
          anime: {
            select: {
              id: true,
              malId: true,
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

  const header = [
    'AniList ID',
    'Source MAL ID',
    'Linked DB Anime ID',
    'Assigned DB MAL ID',
    'Title English',
    'Title Romaji',
    'Title Native',
    'Format',
    'Season',
    'Year',
    'Episodes',
    'Eligibility Status',
    'Conflict Flag',
    'Conflict Reason',
    'Cover Image URL',
    'Genres',
  ];

  const rows = job.records.map((rec) => {
    const raw = rec.rawData as unknown as AniListAnime;
    return [
      raw.id,
      raw.idMal ?? '',
      rec.anime?.id ?? '',
      rec.anime?.malId ?? '',
      raw.title?.english ?? '',
      raw.title?.romaji ?? '',
      raw.title?.native ?? '',
      raw.format ?? '',
      raw.season ?? '',
      raw.seasonYear ?? '',
      raw.episodes ?? '',
      rec.anime?.eligibility?.status ?? 'NEEDS_REVIEW',
      rec.conflictFlag ? 'YES' : 'NO',
      rec.conflictReason ?? '',
      raw.coverImage?.extraLarge || raw.coverImage?.large || '',
      (raw.genres || []).join('|'),
    ];
  });

  const csv = [header, ...rows]
    .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="otikon-import-job-${job.id.slice(0, 8)}.csv"`,
    },
  });
}

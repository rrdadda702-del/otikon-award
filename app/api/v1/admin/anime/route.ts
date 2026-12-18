import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const sp = request.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim();
  const status = (sp.get('eligibility') || '').toUpperCase();
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = 30;

  const where = {
    ...(q
      ? {
          OR: [
            { titleEnglish: { contains: q, mode: 'insensitive' as const } },
            { titleRomaji: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
    ...(status ? { eligibility: { status: status as 'ELIGIBLE' | 'PROVISIONAL' | 'INELIGIBLE' | 'DELAYED' | 'NEEDS_REVIEW' } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.anime.count({ where }),
    prisma.anime.findMany({
      where,
      orderBy: [{ popularity: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        eligibility: true,
        _count: { select: { characters: true, musicTracks: true, episodes: true } },
      },
    }),
  ]);

  return NextResponse.json({ total, page, limit, items });
}

const patchAnimeSchema = z.object({
  animeId: z.string().uuid(),
  titleEnglish: z.string().max(300).nullable().optional(),
  confirmedEpisodes: z.number().int().min(0).max(5000).nullable().optional(),
  isRecap: z.boolean().optional(),
  verificationStatus: z.enum(['UNVERIFIED', 'VERIFIED', 'CONFLICT']).optional(),
  synopsis: z.string().max(10000).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = patchAnimeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid anime update payload' }, { status: 400 });
  }

  const { animeId, ...fields } = parsed.data;
  const updated = await prisma.anime.update({
    where: { id: animeId },
    data: fields,
  });

  await recordAdminAuditLog(auth.user.id, 'ANIME_UPDATED', 'ANIME', animeId, fields);
  return NextResponse.json({ anime: updated });
}

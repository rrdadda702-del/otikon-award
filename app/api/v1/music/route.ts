import { NextRequest, NextResponse } from 'next/server';
import type { Prisma, TrackType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

const VALID_TYPES = new Set(['OPENING', 'ENDING', 'INSERT', 'BGM', 'OST', 'CHARACTER_SONG']);

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = Math.max(1, Math.min(60, Number(sp.get('limit') || 24)));
  const q = (sp.get('q') || '').trim();
  const trackType = (sp.get('trackType') || '').toUpperCase();

  const where: Prisma.MusicTrackWhereInput = {};
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { titleJapanese: { contains: q, mode: 'insensitive' } },
      { artist: { contains: q, mode: 'insensitive' } },
      { vocalist: { contains: q, mode: 'insensitive' } },
      { composer: { contains: q, mode: 'insensitive' } },
      { anime: { titleEnglish: { contains: q, mode: 'insensitive' } } },
      { anime: { titleRomaji: { contains: q, mode: 'insensitive' } } },
    ];
  }
  if (VALID_TYPES.has(trackType)) {
    where.trackType = trackType as TrackType;
  }

  const [total, items] = await Promise.all([
    prisma.musicTrack.count({ where }),
    prisma.musicTrack.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { title: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, releaseYear: true } },
        episodeRanges: true,
      },
    }),
  ]);

  return NextResponse.json({ page, limit, total, totalPages: Math.ceil(total / limit), items });
}

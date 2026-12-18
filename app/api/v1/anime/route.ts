import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = Math.max(1, Math.min(60, Number(sp.get('limit') || 24)));
  const q = (sp.get('q') || '').trim();
  const season = (sp.get('season') || '').toUpperCase();
  const format = (sp.get('format') || '').toUpperCase();
  const eligibility = (sp.get('eligibility') || '').toUpperCase();
  const genre = (sp.get('genre') || '').trim();
  const year = sp.get('year') ? Number(sp.get('year')) : undefined;
  const sort = sp.get('sort') || 'popularity';

  const where: Prisma.AnimeWhereInput = {};
  if (q) {
    where.OR = [
      { titleEnglish: { contains: q, mode: 'insensitive' } },
      { titleRomaji: { contains: q, mode: 'insensitive' } },
      { titleJapanese: { contains: q, mode: 'insensitive' } },
      { alternativeTitles: { some: { title: { contains: q, mode: 'insensitive' } } } },
    ];
  }
  if (season && ['WINTER', 'SPRING', 'SUMMER', 'FALL'].includes(season)) {
    where.releaseSeason = season;
  }
  if (format && ['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC'].includes(format)) {
    where.format = format;
  }
  if (year && !Number.isNaN(year)) {
    where.releaseYear = year;
  }
  if (eligibility && ['ELIGIBLE', 'PROVISIONAL', 'INELIGIBLE', 'DELAYED', 'NEEDS_REVIEW'].includes(eligibility)) {
    where.eligibility = { status: eligibility as 'ELIGIBLE' | 'PROVISIONAL' | 'INELIGIBLE' | 'DELAYED' | 'NEEDS_REVIEW' };
  }
  if (genre) {
    where.genres = { some: { name: { equals: genre, mode: 'insensitive' } } };
  }

  const orderBy: Prisma.AnimeOrderByWithRelationInput =
    sort === 'score'
      ? { averageScore: 'desc' }
      : sort === 'title'
        ? { titleRomaji: 'asc' }
        : sort === 'recent'
          ? { startDate: 'desc' }
          : { popularity: 'desc' };

  const [total, items] = await Promise.all([
    prisma.anime.count({ where }),
    prisma.anime.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        eligibility: { select: { status: true, has2026Premiere: true, has2026Episodes: true, isRecap: true } },
        genres: { where: { kind: 'GENRE' }, select: { name: true } },
        studioCredits: { include: { studio: { select: { id: true, name: true } } } },
      },
    }),
  ]);

  return NextResponse.json({
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    items,
  });
}

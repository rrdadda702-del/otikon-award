import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const edition = await getOrCreate2026Edition();
  const sp = request.nextUrl.searchParams;
  const categoryId = sp.get('categoryId') || undefined;
  const group = (sp.get('group') || '').toUpperCase() || undefined;
  const q = (sp.get('q') || '').trim();

  const nominations = await prisma.nomination.findMany({
    where: {
      removedAt: null,
      category: {
        editionId: edition.id,
        active: true,
        ...(group ? { groupName: group } : {}),
      },
      ...(categoryId ? { categoryId } : {}),
      ...(q ? { nomineeLabel: { contains: q, mode: 'insensitive' } } : {}),
    },
    orderBy: [{ category: { sortOrder: 'asc' } }, { approvedAt: 'asc' }],
    include: {
      category: { select: { id: true, slug: true, name: true, groupName: true, nomineeType: true } },
      anime: { select: { id: true, aniListId: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, format: true, releaseSeason: true, releaseYear: true } },
      character: { select: { id: true, name: true, imageUrl: true } },
      voiceActor: { select: { id: true, name: true, language: true, imageUrl: true } },
      musicTrack: { select: { id: true, title: true, artist: true, trackType: true, coverImageUrl: true, anime: { select: { id: true, coverImageUrl: true, titleEnglish: true, titleRomaji: true } } } },
      studio: { select: { id: true, name: true, imageUrl: true } },
      staff: { select: { id: true, name: true, primaryRole: true, imageUrl: true } },
    },
  });

  return NextResponse.json(
    { nominations },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  );
}

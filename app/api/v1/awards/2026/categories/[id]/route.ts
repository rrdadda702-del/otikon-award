import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';

export const runtime = 'nodejs';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const edition = await getOrCreate2026Edition();

  const category = await prisma.awardCategory.findFirst({
    where: UUID_RE.test(id) ? { id, editionId: edition.id } : { slug: id, editionId: edition.id },
    include: {
      nominations: {
        where: { removedAt: null },
        orderBy: { approvedAt: 'asc' },
        include: {
          anime: { select: { id: true, aniListId: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, bannerImageUrl: true, format: true, releaseSeason: true, releaseYear: true, averageScore: true } },
          character: { select: { id: true, aniListId: true, name: true, nameJapanese: true, imageUrl: true, category: true } },
          voiceActor: { select: { id: true, name: true, nameJapanese: true, language: true, imageUrl: true } },
          musicTrack: { select: { id: true, title: true, artist: true, trackType: true, coverImageUrl: true, officialVideoUrl: true, officialStreamUrl: true, anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true } } } },
          studio: { select: { id: true, name: true, imageUrl: true } },
          staff: { select: { id: true, name: true, primaryRole: true, imageUrl: true } },
          episode: { select: { id: true, episodeNumber: true, title: true, airDate: true, thumbnailUrl: true } },
        },
      },
    },
  });

  if (!category) return NextResponse.json({ error: 'Award category not found' }, { status: 404 });
  return NextResponse.json(
    { category },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  );
}

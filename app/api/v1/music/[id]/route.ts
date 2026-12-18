import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const track = await prisma.musicTrack.findUnique({
    where: { id },
    include: {
      anime: {
        select: {
          id: true,
          aniListId: true,
          titleEnglish: true,
          titleRomaji: true,
          coverImageUrl: true,
          bannerImageUrl: true,
          releaseYear: true,
          releaseSeason: true,
        },
      },
      episodeRanges: true,
    },
  });
  if (!track) return NextResponse.json({ error: 'Music track not found' }, { status: 404 });
  return NextResponse.json({ track });
}

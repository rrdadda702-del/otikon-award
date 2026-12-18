import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studio = await prisma.studio.findUnique({
    where: { id },
    include: {
      anime: {
        include: {
          anime: {
            select: {
              id: true,
              aniListId: true,
              titleEnglish: true,
              titleRomaji: true,
              coverImageUrl: true,
              format: true,
              releaseYear: true,
              releaseSeason: true,
              averageScore: true,
            },
          },
        },
      },
    },
  });
  if (!studio) return NextResponse.json({ error: 'Studio not found' }, { status: 404 });
  return NextResponse.json({ studio });
}

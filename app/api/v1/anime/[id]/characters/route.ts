import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const anime = await prisma.anime.findUnique({
    where: UUID_RE.test(id) ? { id } : { aniListId: Number(id) || -1 },
    select: {
      id: true,
      characters: {
        include: {
          character: {
            include: { voiceActors: { include: { voiceActor: true } } },
          },
        },
      },
    },
  });
  if (!anime) return NextResponse.json({ error: 'Anime not found' }, { status: 404 });
  return NextResponse.json({ characters: anime.characters });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const where = UUID_RE.test(id) ? { id } : /^\d+$/.test(id) ? { aniListId: Number(id) } : null;
  if (!where) return NextResponse.json({ error: 'Invalid character ID' }, { status: 400 });

  const character = await prisma.character.findUnique({
    where,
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
              releaseYear: true,
              releaseSeason: true,
            },
          },
        },
      },
      voiceActors: {
        include: {
          voiceActor: true,
          anime: { select: { id: true, titleEnglish: true, titleRomaji: true } },
        },
      },
    },
  });

  if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });
  return NextResponse.json({ character });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const where = UUID_RE.test(id) ? { id } : { aniListId: Number(id) || -1 };
  const character = await prisma.character.findUnique({
    where,
    select: {
      id: true,
      name: true,
      voiceActors: {
        include: {
          voiceActor: true,
          anime: { select: { id: true, titleEnglish: true, titleRomaji: true } },
        },
      },
    },
  });
  if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });
  return NextResponse.json({ voiceActors: character.voiceActors });
}

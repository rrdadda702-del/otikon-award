import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const voiceActor = await prisma.voiceActor.findUnique({
    where: { id },
    include: {
      credits: {
        include: {
          character: { select: { id: true, name: true, nameJapanese: true, imageUrl: true, category: true } },
          anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, releaseYear: true } },
        },
      },
    },
  });
  if (!voiceActor) return NextResponse.json({ error: 'Voice actor not found' }, { status: 404 });
  return NextResponse.json({ voiceActor });
}

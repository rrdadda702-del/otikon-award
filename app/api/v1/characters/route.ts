import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = Math.max(1, Math.min(60, Number(sp.get('limit') || 24)));
  const q = (sp.get('q') || '').trim();
  const category = (sp.get('category') || '').toUpperCase();

  const where: Prisma.CharacterWhereInput = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { nameJapanese: { contains: q, mode: 'insensitive' } },
    ];
  }
  if (category) {
    where.category = category;
  }

  const [total, items] = await Promise.all([
    prisma.character.count({ where }),
    prisma.character.findMany({
      where,
      orderBy: [{ popularity: 'desc' }, { name: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        anime: {
          include: {
            anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true } },
          },
          take: 3,
        },
        voiceActors: {
          include: { voiceActor: { select: { id: true, name: true, language: true, imageUrl: true } } },
          take: 3,
        },
      },
    }),
  ]);

  return NextResponse.json({ page, limit, total, totalPages: Math.ceil(total / limit), items });
}

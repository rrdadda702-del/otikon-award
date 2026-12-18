import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = Math.max(1, Math.min(60, Number(sp.get('limit') || 24)));
  const q = (sp.get('q') || '').trim();
  const language = (sp.get('language') || '').toUpperCase();

  const where = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' as const } },
            { nameJapanese: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
    ...(language ? { language } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.voiceActor.count({ where }),
    prisma.voiceActor.findMany({
      where,
      orderBy: [{ credits: { _count: 'desc' } }, { name: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { credits: true } },
        credits: {
          take: 3,
          include: {
            character: { select: { id: true, name: true, imageUrl: true } },
            anime: { select: { id: true, titleEnglish: true, titleRomaji: true } },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({ page, limit, total, totalPages: Math.ceil(total / limit), items });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const limit = Math.max(1, Math.min(60, Number(sp.get('limit') || 24)));
  const q = (sp.get('q') || '').trim();

  const where = q ? { name: { contains: q, mode: 'insensitive' as const } } : {};

  const [total, items] = await Promise.all([
    prisma.studio.count({ where }),
    prisma.studio.findMany({
      where,
      orderBy: [{ anime: { _count: 'desc' } }, { name: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { anime: true } },
        anime: {
          take: 4,
          include: { anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true } } },
        },
      },
    }),
  ]);

  return NextResponse.json({ page, limit, total, totalPages: Math.ceil(total / limit), items });
}

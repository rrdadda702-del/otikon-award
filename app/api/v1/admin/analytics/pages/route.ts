import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser } from '@/lib/auth';
import { getDateRangeFromFilter } from '@/lib/analytics';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const sp = request.nextUrl.searchParams;
  const { start, end } = getDateRangeFromFilter(sp.get('range'), sp.get('start'), sp.get('end'));

  const [topPages, topAnimeEvents, topCharEvents] = await Promise.all([
    prisma.visitorEvent.groupBy({
      by: ['path'],
      where: { isTestData: false, createdAt: { gte: start, lte: end } },
      _count: { path: true },
      orderBy: { _count: { path: 'desc' } },
      take: 15,
    }),
    prisma.visitorEvent.groupBy({
      by: ['entityId'],
      where: { isTestData: false, entityType: 'ANIME', entityId: { not: null }, createdAt: { gte: start, lte: end } },
      _count: { entityId: true },
      orderBy: { _count: { entityId: 'desc' } },
      take: 10,
    }),
    prisma.visitorEvent.groupBy({
      by: ['entityId'],
      where: { isTestData: false, entityType: 'CHARACTER', entityId: { not: null }, createdAt: { gte: start, lte: end } },
      _count: { entityId: true },
      orderBy: { _count: { entityId: 'desc' } },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    topPages: topPages.map((p) => ({ path: p.path, views: p._count.path })),
    topAnime: topAnimeEvents.map((a) => ({ entityId: a.entityId, views: a._count.entityId })),
    topCharacters: topCharEvents.map((c) => ({ entityId: c.entityId, views: c._count.entityId })),
  });
}

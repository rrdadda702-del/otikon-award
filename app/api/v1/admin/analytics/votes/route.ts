import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser, getOrCreate2026Edition } from '@/lib/auth';
import { getDateRangeFromFilter } from '@/lib/analytics';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const sp = request.nextUrl.searchParams;
  const { start, end } = getDateRangeFromFilter(sp.get('range'), sp.get('start'), sp.get('end'));
  const edition = await getOrCreate2026Edition();

  const [votes, byCategory] = await Promise.all([
    prisma.vote.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.awardCategory.findMany({
      where: { editionId: edition.id, active: true },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        groupName: true,
        _count: { select: { votes: true } },
      },
    }),
  ]);

  const dailyMap = new Map<string, number>();
  for (const v of votes) {
    const day = v.createdAt.toISOString().slice(0, 10);
    dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
  }

  return NextResponse.json({
    daily: [...dailyMap.entries()].map(([date, count]) => ({ date, votes: count })),
    byCategory: byCategory.map((c) => ({ id: c.id, name: c.name, groupName: c.groupName, votes: c._count.votes })),
  });
}

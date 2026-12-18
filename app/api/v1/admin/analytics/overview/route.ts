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
  const activeThreshold = new Date(Date.now() - 15 * 60 * 1000);

  const [pageViews, visitors, sessions, activeVisitors, registrations, votes] = await Promise.all([
    prisma.visitorEvent.count({ where: { isTestData: false, createdAt: { gte: start, lte: end } } }),
    prisma.visitorEvent.groupBy({ by: ['visitorKeyHash'], where: { isTestData: false, createdAt: { gte: start, lte: end } } }),
    prisma.visitorEvent.groupBy({ by: ['sessionKeyHash'], where: { isTestData: false, createdAt: { gte: start, lte: end } } }),
    prisma.visitorEvent.groupBy({ by: ['sessionKeyHash'], where: { isTestData: false, createdAt: { gte: activeThreshold } } }),
    prisma.user.count({ where: { deletedAt: null, createdAt: { gte: start, lte: end } } }),
    prisma.vote.count({ where: { createdAt: { gte: start, lte: end } } }),
  ]);

  return NextResponse.json({
    range: { start, end },
    overview: {
      pageViews,
      uniqueVisitors: visitors.length,
      sessions: sessions.length,
      currentlyActiveVisitors: activeVisitors.length,
      registrations,
      votes,
    },
  });
}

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

  const [events, devices, browsers, regions] = await Promise.all([
    prisma.visitorEvent.findMany({
      where: { isTestData: false, createdAt: { gte: start, lte: end } },
      select: { createdAt: true, visitorKeyHash: true, sessionKeyHash: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.visitorEvent.groupBy({
      by: ['deviceCategory'],
      where: { isTestData: false, createdAt: { gte: start, lte: end } },
      _count: true,
    }),
    prisma.visitorEvent.groupBy({
      by: ['browserCategory'],
      where: { isTestData: false, createdAt: { gte: start, lte: end } },
      _count: true,
    }),
    prisma.visitorEvent.groupBy({
      by: ['region'],
      where: { isTestData: false, createdAt: { gte: start, lte: end }, region: { not: null } },
      _count: true,
    }),
  ]);

  const dailyMap = new Map<string, { pageViews: number; visitors: Set<string>; sessions: Set<string> }>();
  for (const ev of events) {
    const day = ev.createdAt.toISOString().slice(0, 10);
    if (!dailyMap.has(day)) {
      dailyMap.set(day, { pageViews: 0, visitors: new Set(), sessions: new Set() });
    }
    const bucket = dailyMap.get(day)!;
    bucket.pageViews += 1;
    bucket.visitors.add(ev.visitorKeyHash);
    bucket.sessions.add(ev.sessionKeyHash);
  }

  return NextResponse.json({
    daily: [...dailyMap.entries()].map(([date, b]) => ({
      date,
      pageViews: b.pageViews,
      uniqueVisitors: b.visitors.size,
      sessions: b.sessions.size,
    })),
    devices: devices.map((d) => ({ device: d.deviceCategory, count: d._count })),
    browsers: browsers.map((b) => ({ browser: b.browserCategory || 'Unknown', count: b._count })),
    regions: regions.map((r) => ({ region: r.region || 'Unknown', count: r._count })),
  });
}

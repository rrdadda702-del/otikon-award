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

  const users = await prisma.user.findMany({
    where: { deletedAt: null, createdAt: { gte: start, lte: end } },
    select: { createdAt: true, emailVerifiedAt: true },
    orderBy: { createdAt: 'asc' },
  });

  const dailyMap = new Map<string, { total: number; verified: number }>();
  for (const u of users) {
    const day = u.createdAt.toISOString().slice(0, 10);
    if (!dailyMap.has(day)) dailyMap.set(day, { total: 0, verified: 0 });
    const entry = dailyMap.get(day)!;
    entry.total += 1;
    if (u.emailVerifiedAt) entry.verified += 1;
  }

  return NextResponse.json({
    daily: [...dailyMap.entries()].map(([date, v]) => ({ date, registrations: v.total, verified: v.verified })),
  });
}

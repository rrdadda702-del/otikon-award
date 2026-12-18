import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const edition = await getOrCreate2026Edition();
  const group = (request.nextUrl.searchParams.get('group') || '').toUpperCase();
  const includeInactive = request.nextUrl.searchParams.get('all') === '1';

  const categories = await prisma.awardCategory.findMany({
    where: {
      editionId: edition.id,
      ...(includeInactive ? {} : { active: true }),
      ...(group ? { groupName: group } : {}),
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          nominations: { where: { removedAt: null } },
        },
      },
    },
  });

  return NextResponse.json(
    { categories },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  );
}

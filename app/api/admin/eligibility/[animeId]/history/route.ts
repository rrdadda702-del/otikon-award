import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ animeId: string }> }
) {
  const guard = await requireAdminApi('eligibility:review');
  if (guard.errorResponse) return guard.errorResponse;

  const { animeId } = await context.params;
  const history = await prisma.eligibilityHistory.findMany({
    where: { animeId },
    orderBy: { createdAt: 'desc' },
    include: {
      reviewer: { select: { id: true, username: true, role: true } },
    },
  });

  return NextResponse.json({ history });
}

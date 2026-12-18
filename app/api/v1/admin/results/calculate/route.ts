import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition, recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { calculateAndSnapshot2026Results } from '@/lib/results';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const edition = await getOrCreate2026Edition();
  const snapshots = await prisma.resultsSnapshot.findMany({
    where: { editionId: edition.id },
    orderBy: [{ category: { sortOrder: 'asc' } }, { rank: 'asc' }],
    include: { category: { select: { id: true, name: true, groupName: true } } },
  });

  return NextResponse.json({ edition, snapshots });
}

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const edition = await getOrCreate2026Edition();
  const result = await calculateAndSnapshot2026Results();

  await recordAdminAuditLog(auth.user.id, 'RESULTS_CALCULATED', 'EDITION', edition.id, {
    calculatedAt: result.calculatedAt.toISOString(),
    categoriesCount: result.summary.length,
    tiesDetected: result.summary.filter((s) => s.hasTie).length,
  });

  return NextResponse.json(result);
}

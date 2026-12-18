import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getVotingStatus, recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { calculateAndSnapshot2026Results } from '@/lib/results';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const status = await getVotingStatus();
  if (status.isOpen) {
    return NextResponse.json(
      { error: 'Results cannot be published while public voting is still open. Close voting or wait until the deadline passes.' },
      { status: 400 }
    );
  }

  // Always recalculate from valid votes right before publication so there is zero chance of tampering
  await calculateAndSnapshot2026Results();

  const publishedAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    await tx.resultsSnapshot.updateMany({
      where: { editionId: status.edition.id },
      data: { publishedAt },
    });
    return tx.awardEdition.update({
      where: { id: status.edition.id },
      data: {
        resultsPublishedAt: publishedAt,
        resultsPublishedBy: auth.user.id,
      },
    });
  });

  await recordAdminAuditLog(auth.user.id, 'RESULTS_PUBLISHED', 'EDITION', updated.id, {
    publishedAt: publishedAt.toISOString(),
  });

  return NextResponse.json({ edition: updated, publishedAt });
}

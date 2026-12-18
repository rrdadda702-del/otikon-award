import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition, recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const edition = await getOrCreate2026Edition();
  const now = new Date();
  const updated = await prisma.awardEdition.update({
    where: { id: edition.id },
    data: {
      votingOpensAt: edition.votingOpensAt && edition.votingOpensAt <= now ? edition.votingOpensAt : now,
      votingManuallyClosed: false,
    },
  });

  await recordAdminAuditLog(auth.user.id, 'VOTING_OPENED', 'EDITION', edition.id, {
    votingOpensAt: updated.votingOpensAt,
    votingClosesAt: updated.votingClosesAt,
  });

  return NextResponse.json({ edition: updated });
}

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
  const updated = await prisma.awardEdition.update({
    where: { id: edition.id },
    data: { votingManuallyClosed: true },
  });

  await recordAdminAuditLog(auth.user.id, 'VOTING_CLOSED', 'EDITION', edition.id);
  return NextResponse.json({ edition: updated });
}

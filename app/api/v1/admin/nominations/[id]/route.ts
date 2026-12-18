import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : 'Removed by administrator';

  const existing = await prisma.nomination.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Nomination not found' }, { status: 404 });

  const updated = await prisma.nomination.update({
    where: { id },
    data: { removedAt: new Date(), removedReason: reason },
  });

  await recordAdminAuditLog(auth.user.id, 'NOMINATION_REMOVED', 'NOMINATION', id, {
    nomineeLabel: existing.nomineeLabel,
    reason,
  });

  return NextResponse.json({ nomination: updated });
}

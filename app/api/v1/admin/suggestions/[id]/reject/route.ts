import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const reviewNote = typeof body.reason === 'string' ? body.reason.slice(0, 400) : null;

  const suggestion = await prisma.nominationSuggestion.findUnique({ where: { id } });
  if (!suggestion) return NextResponse.json({ error: 'Suggestion not found' }, { status: 404 });

  const updated = await prisma.$transaction(async (tx) => {
    const s = await tx.nominationSuggestion.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewNote,
        reviewedBy: auth.user.id,
        reviewedAt: new Date(),
      },
    });

    await tx.notification.create({
      data: {
        userId: suggestion.userId,
        type: 'SUGGESTION_REJECTED',
        title: 'Nomination suggestion reviewed',
        message: `Your suggestion "${suggestion.nomineeLabel}" was not selected${reviewNote ? `: ${reviewNote}` : '.'}`,
        linkUrl: '/suggestions',
      },
    });
    return s;
  });

  await recordAdminAuditLog(auth.user.id, 'SUGGESTION_REJECTED', 'SUGGESTION', id, { reviewNote });
  return NextResponse.json({ suggestion: updated });
}

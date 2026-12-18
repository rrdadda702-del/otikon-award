import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getVotingStatus, requireAuthenticatedUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

const patchSchema = z.object({
  nominationId: z.string().uuid(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;
  if (!auth.user.emailVerifiedAt) {
    return NextResponse.json({ error: 'Email verification required.' }, { status: 403 });
  }

  const status = await getVotingStatus();
  if (!status.isOpen) {
    return NextResponse.json({ error: 'Voting is closed; votes can no longer be changed.' }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid nomination ID.' }, { status: 400 });
  }

  const existing = await prisma.vote.findUnique({ where: { id } });
  if (!existing || existing.userId !== auth.user.id) {
    return NextResponse.json({ error: 'Vote not found.' }, { status: 404 });
  }

  const targetNom = await prisma.nomination.findUnique({ where: { id: parsed.data.nominationId } });
  if (!targetNom || targetNom.removedAt || targetNom.categoryId !== existing.categoryId) {
    return NextResponse.json({ error: 'Invalid nomination for this category.' }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.vote.update({
      where: { id: existing.id },
      data: { nominationId: targetNom.id },
    });
    await tx.voteAuditLog.create({
      data: {
        voteId: v.id,
        categoryId: existing.categoryId,
        oldNominationId: existing.nominationId,
        newNominationId: targetNom.id,
        action: 'CHANGE',
        actorUserId: auth.user.id,
      },
    });
    return v;
  });

  return NextResponse.json({ vote: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const status = await getVotingStatus();
  if (!status.isOpen) {
    return NextResponse.json({ error: 'Voting is closed; votes can no longer be removed.' }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.vote.findUnique({ where: { id } });
  if (!existing || existing.userId !== auth.user.id) {
    return NextResponse.json({ error: 'Vote not found.' }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.voteAuditLog.create({
      data: {
        voteId: existing.id,
        categoryId: existing.categoryId,
        oldNominationId: existing.nominationId,
        newNominationId: null,
        action: 'DELETE',
        actorUserId: auth.user.id,
      },
    });
    await tx.vote.delete({ where: { id: existing.id } });
  });

  return NextResponse.json({ ok: true });
}

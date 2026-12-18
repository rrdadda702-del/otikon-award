import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getVotingStatus, requireAuthenticatedUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { checkRateLimit } from '@/lib/rate-limit';
import { logInfo } from '@/lib/logger';

export const runtime = 'nodejs';

const voteSchema = z.object({
  categoryId: z.string().uuid(),
  nominationId: z.string().uuid(),
});

function nominationMatchesCategoryType(
  nomineeType: string,
  nom: {
    animeId: string | null;
    characterId: string | null;
    voiceActorId: string | null;
    musicTrackId: string | null;
    studioId: string | null;
    staffId: string | null;
  }
): boolean {
  switch (nomineeType) {
    case 'ANIME':
      return Boolean(nom.animeId);
    case 'CHARACTER':
      return Boolean(nom.characterId);
    case 'MUSIC':
      return Boolean(nom.musicTrackId);
    case 'STUDIO':
      return Boolean(nom.studioId);
    case 'PERSON':
      return Boolean(nom.voiceActorId || nom.staffId);
    default:
      return false;
  }
}

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  if (!auth.user.emailVerifiedAt) {
    return NextResponse.json({ error: 'Email verification is required to cast a vote.' }, { status: 403 });
  }

  const rl = await checkRateLimit(`vote:${auth.user.id}`, 120, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Voting rate limit reached. Please slow down.' }, { status: 429 });
  }

  const status = await getVotingStatus();
  if (!status.isOpen) {
    return NextResponse.json(
      {
        error: status.isAfterDeadline
          ? 'Voting has closed at the January 25, 2027 11:59 PM IST deadline.'
          : 'Voting is not currently open.',
      },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid category or nomination selection.' }, { status: 400 });
  }

  const { categoryId, nominationId } = parsed.data;

  const [category, nomination] = await Promise.all([
    prisma.awardCategory.findUnique({ where: { id: categoryId } }),
    prisma.nomination.findUnique({ where: { id: nominationId } }),
  ]);

  if (!category || !category.active || category.editionId !== status.edition.id) {
    return NextResponse.json({ error: 'Category is inactive or not part of the 2026 edition.' }, { status: 404 });
  }

  if (!nomination || nomination.removedAt || nomination.categoryId !== category.id) {
    return NextResponse.json({ error: 'Nomination is invalid or not approved for this category.' }, { status: 400 });
  }

  if (!nominationMatchesCategoryType(category.nomineeType, nomination)) {
    return NextResponse.json({ error: 'Nomination type does not match category nominee type.' }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.vote.findUnique({
      where: { userId_categoryId: { userId: auth.user.id, categoryId } },
    });

    if (existing) {
      if (existing.nominationId === nominationId) {
        return { vote: existing, changed: false };
      }
      const updated = await tx.vote.update({
        where: { id: existing.id },
        data: { nominationId },
      });
      await tx.voteAuditLog.create({
        data: {
          voteId: updated.id,
          categoryId,
          oldNominationId: existing.nominationId,
          newNominationId: nominationId,
          action: 'CHANGE',
          actorUserId: auth.user.id,
        },
      });
      return { vote: updated, changed: true };
    }

    const created = await tx.vote.create({
      data: {
        userId: auth.user.id,
        categoryId,
        nominationId,
      },
    });
    await tx.voteAuditLog.create({
      data: {
        voteId: created.id,
        categoryId,
        oldNominationId: null,
        newNominationId: nominationId,
        action: 'CAST',
        actorUserId: auth.user.id,
      },
    });

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    await tx.analyticsDaily.upsert({
      where: { date: today },
      create: { date: today, votesCast: 1 },
      update: { votesCast: { increment: 1 } },
    });

    return { vote: created, changed: false };
  });

  logInfo('vote.recorded', {
    userId: auth.user.id,
    categoryId,
    voteId: result.vote.id,
    action: result.changed ? 'CHANGE' : 'CAST',
  });

  return NextResponse.json(
    {
      vote: {
        id: result.vote.id,
        categoryId: result.vote.categoryId,
        nominationId: result.vote.nominationId,
        updatedAt: result.vote.updatedAt,
      },
    },
    { status: 201 }
  );
}

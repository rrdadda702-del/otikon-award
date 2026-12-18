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
  const suggestion = await prisma.nominationSuggestion.findUnique({
    where: { id },
    include: {
      anime: { select: { coverImageUrl: true, format: true, releaseSeason: true, releaseYear: true } },
      character: { select: { imageUrl: true, nameJapanese: true } },
      voiceActor: { select: { imageUrl: true, language: true } },
      musicTrack: { select: { coverImageUrl: true, artist: true, anime: { select: { coverImageUrl: true } } } },
      studio: { select: { imageUrl: true } },
      staff: { select: { imageUrl: true, primaryRole: true } },
    },
  });

  if (!suggestion) return NextResponse.json({ error: 'Suggestion not found' }, { status: 404 });
  if (suggestion.status !== 'PENDING') {
    return NextResponse.json({ error: 'Suggestion has already been reviewed.' }, { status: 400 });
  }

  const imageUrl =
    suggestion.anime?.coverImageUrl ||
    suggestion.character?.imageUrl ||
    suggestion.voiceActor?.imageUrl ||
    suggestion.musicTrack?.coverImageUrl ||
    suggestion.musicTrack?.anime?.coverImageUrl ||
    suggestion.studio?.imageUrl ||
    suggestion.staff?.imageUrl ||
    null;

  const nomineeSubtitle =
    suggestion.anime
      ? `${suggestion.anime.format || 'Anime'} · ${suggestion.anime.releaseSeason || ''} ${suggestion.anime.releaseYear || 2026}`.trim()
      : suggestion.voiceActor
        ? `${suggestion.voiceActor.language} Voice Actor`
        : suggestion.musicTrack?.artist || suggestion.staff?.primaryRole || null;

  const nomination = await prisma.$transaction(async (tx) => {
    await tx.nominationSuggestion.update({
      where: { id: suggestion.id },
      data: {
        status: 'APPROVED',
        reviewedBy: auth.user.id,
        reviewedAt: new Date(),
      },
    });

    const created = await tx.nomination.create({
      data: {
        categoryId: suggestion.categoryId,
        animeId: suggestion.animeId,
        characterId: suggestion.characterId,
        voiceActorId: suggestion.voiceActorId,
        musicTrackId: suggestion.musicTrackId,
        studioId: suggestion.studioId,
        staffId: suggestion.staffId,
        nomineeLabel: suggestion.nomineeLabel,
        nomineeSubtitle,
        imageUrl,
        sourceSuggestionId: suggestion.id,
        approvedBy: auth.user.id,
      },
    });

    await tx.notification.create({
      data: {
        userId: suggestion.userId,
        type: 'SUGGESTION_APPROVED',
        title: 'Nomination suggestion approved',
        message: `Your suggestion "${suggestion.nomineeLabel}" was approved for the 2026 OTIKON AWARD ballot.`,
        linkUrl: '/vote',
      },
    });

    return created;
  });

  await recordAdminAuditLog(auth.user.id, 'SUGGESTION_APPROVED', 'SUGGESTION', suggestion.id, {
    nominationId: nomination.id,
    nomineeLabel: suggestion.nomineeLabel,
  });

  return NextResponse.json({ nomination });
}

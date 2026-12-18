import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasPermission, requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { animePayloadSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('anime:read');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const anime = await prisma.anime.findUnique({
    where: { id },
    include: {
      genres: true,
      alternativeTitles: true,
      eligibility: {
        include: {
          reviewer: { select: { id: true, username: true, role: true } },
        },
      },
      eligibilityHistory: {
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          reviewer: { select: { id: true, username: true, role: true } },
        },
      },
      studioCredits: { include: { studio: true } },
      characters: { take: 24, include: { character: true } },
      musicTracks: true,
      nominations: {
        where: { removedAt: null },
        include: {
          category: { select: { id: true, name: true, groupName: true } },
          _count: { select: { votes: true } },
        },
      },
      sourceRecords: {
        orderBy: { importedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          source: true,
          externalId: true,
          conflictFlag: true,
          conflictReason: true,
          importedAt: true,
          importJobId: true,
        },
      },
    },
  });

  if (!anime) {
    return NextResponse.json({ error: 'Anime not found.' }, { status: 404 });
  }

  return NextResponse.json({ anime });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('anime:write');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const existing = await prisma.anime.findUnique({
    where: { id },
    include: { genres: { select: { name: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Anime not found.' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = animePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const data = parsed.data;

  if (data.aniListId !== undefined && data.aniListId !== null && data.aniListId !== existing.aniListId) {
    const owner = await prisma.anime.findUnique({
      where: { aniListId: data.aniListId },
      select: { id: true, titleRomaji: true },
    });
    if (owner && owner.id !== existing.id) {
      return NextResponse.json(
        { error: `AniList ID #${data.aniListId} is already assigned to "${owner.titleRomaji}".` },
        { status: 409 }
      );
    }
  }
  if (data.malId !== undefined && data.malId !== null && data.malId !== existing.malId) {
    const owner = await prisma.anime.findUnique({
      where: { malId: data.malId },
      select: { id: true, titleRomaji: true },
    });
    if (owner && owner.id !== existing.id) {
      return NextResponse.json(
        { error: `MAL ID #${data.malId} is already assigned to "${owner.titleRomaji}".` },
        { status: 409 }
      );
    }
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.anime.update({
      where: { id: existing.id },
      data: {
        aniListId: data.aniListId !== undefined ? data.aniListId : existing.aniListId,
        malId: data.malId !== undefined ? data.malId : existing.malId,
        titleEnglish: data.titleEnglish !== undefined ? data.titleEnglish : existing.titleEnglish,
        titleRomaji: data.titleRomaji,
        titleJapanese: data.titleJapanese !== undefined ? data.titleJapanese : existing.titleJapanese,
        synopsis: data.synopsis !== undefined ? data.synopsis : existing.synopsis,
        format: data.format !== undefined ? (data.format ? data.format.toUpperCase() : null) : existing.format,
        status: data.status !== undefined ? (data.status ? data.status.toUpperCase() : null) : existing.status,
        releaseYear: data.releaseYear !== undefined ? data.releaseYear : existing.releaseYear,
        releaseSeason:
          data.releaseSeason !== undefined
            ? data.releaseSeason
              ? data.releaseSeason.toUpperCase()
              : null
            : existing.releaseSeason,
        startDate:
          data.startDate !== undefined
            ? data.startDate
              ? new Date(data.startDate)
              : null
            : existing.startDate,
        endDate:
          data.endDate !== undefined
            ? data.endDate
              ? new Date(data.endDate)
              : null
            : existing.endDate,
        announcedEpisodes:
          data.announcedEpisodes !== undefined ? data.announcedEpisodes : existing.announcedEpisodes,
        confirmedEpisodes:
          data.confirmedEpisodes !== undefined ? data.confirmedEpisodes : existing.confirmedEpisodes,
        duration: data.duration !== undefined ? data.duration : existing.duration,
        demographics: data.demographics !== undefined ? data.demographics : existing.demographics,
        ageClassification:
          data.ageClassification !== undefined ? data.ageClassification : existing.ageClassification,
        sourceMaterial: data.sourceMaterial !== undefined ? data.sourceMaterial : existing.sourceMaterial,
        originalCreator:
          data.originalCreator !== undefined ? data.originalCreator : existing.originalCreator,
        officialWebsite:
          data.officialWebsite !== undefined ? data.officialWebsite : existing.officialWebsite,
        trailerUrl: data.trailerUrl !== undefined ? data.trailerUrl : existing.trailerUrl,
        coverImageUrl: data.coverImageUrl !== undefined ? data.coverImageUrl : existing.coverImageUrl,
        bannerImageUrl: data.bannerImageUrl !== undefined ? data.bannerImageUrl : existing.bannerImageUrl,
        averageScore: data.averageScore !== undefined ? data.averageScore : existing.averageScore,
        popularity: data.popularity !== undefined ? data.popularity : existing.popularity,
        isRecap: data.isRecap !== undefined ? data.isRecap : existing.isRecap,
        verificationStatus: data.verificationStatus ?? existing.verificationStatus,
      },
      include: { genres: true, eligibility: true },
    });

    if (data.genres !== undefined) {
      await tx.animeGenre.deleteMany({
        where: { animeId: existing.id, kind: 'GENRE' },
      });
      const uniqueGenres = [...new Set(data.genres.map((g) => g.trim()).filter(Boolean))];
      if (uniqueGenres.length > 0) {
        await tx.animeGenre.createMany({
          data: uniqueGenres.map((name) => ({
            animeId: existing.id,
            name,
            kind: 'GENRE',
          })),
          skipDuplicates: true,
        });
      }
    }

    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ANIME_UPDATE',
        entityType: 'ANIME',
        entityId: existing.id,
        summary: `Updated anime "${next.titleEnglish || next.titleRomaji}".`,
        before: {
          titleEnglish: existing.titleEnglish,
          titleRomaji: existing.titleRomaji,
          malId: existing.malId,
          aniListId: existing.aniListId,
          format: existing.format,
          releaseYear: existing.releaseYear,
          verificationStatus: existing.verificationStatus,
          coverImageUrl: existing.coverImageUrl,
        },
        after: {
          titleEnglish: next.titleEnglish,
          titleRomaji: next.titleRomaji,
          malId: next.malId,
          aniListId: next.aniListId,
          format: next.format,
          releaseYear: next.releaseYear,
          verificationStatus: next.verificationStatus,
          coverImageUrl: next.coverImageUrl,
        },
        ipAddress,
        userAgent,
      },
      tx
    );

    return next;
  });

  return NextResponse.json({ anime: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('anime:delete');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const anime = await prisma.anime.findUnique({
    where: { id },
    include: {
      nominations: {
        where: { removedAt: null },
        include: { _count: { select: { votes: true } } },
      },
    },
  });
  if (!anime) {
    return NextResponse.json({ error: 'Anime not found.' }, { status: 404 });
  }

  const totalVotesOnAnime = anime.nominations.reduce((sum, n) => sum + n._count.votes, 0);
  if (totalVotesOnAnime > 0) {
    return NextResponse.json(
      { error: 'Cannot delete an anime that has active nominations with cast votes.' },
      { status: 409 }
    );
  }

  if (anime.nominations.length > 0 && !hasPermission(guard.auth.user.role, 'anime:bulk_delete')) {
    return NextResponse.json(
      { error: 'Only Super Admins can delete an anime that already has active nominations.' },
      { status: 403 }
    );
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);
  await prisma.$transaction(async (tx) => {
    await tx.anime.delete({ where: { id: anime.id } });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ANIME_DELETE',
        entityType: 'ANIME',
        entityId: anime.id,
        summary: `Deleted anime "${anime.titleEnglish || anime.titleRomaji}".`,
        before: {
          id: anime.id,
          titleRomaji: anime.titleRomaji,
          aniListId: anime.aniListId,
          malId: anime.malId,
        },
        ipAddress,
        userAgent,
      },
      tx
    );
  });

  return NextResponse.json({ deleted: true, id: anime.id });
}

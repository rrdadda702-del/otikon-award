import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { findAllEligibleCandidatesForCategory } from '@/lib/admin/awards';
import {
  bulkNominateEligibleSchema,
  nominationCreateSchema,
  suggestionReviewSchema,
} from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi('nominations:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const params = request.nextUrl.searchParams;
  const eligibleCandidatesForCategoryId = params.get('eligibleCandidatesForCategoryId');
  const formatFilter = params.get('format') || undefined;

  if (eligibleCandidatesForCategoryId) {
    const result = await findAllEligibleCandidatesForCategory(
      eligibleCandidatesForCategoryId,
      formatFilter
    );
    if (!result) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  }

  const categoryId = params.get('categoryId') || undefined;
  const includeRemoved = params.get('includeRemoved') === 'true';
  const search = (params.get('search') || '').trim();
  const suggestionStatus = (params.get('suggestionStatus') || '').trim().toUpperCase();

  const nomWhere: Prisma.NominationWhereInput = {
    ...(categoryId ? { categoryId } : {}),
    ...(includeRemoved ? {} : { removedAt: null }),
    ...(search
      ? {
          OR: [
            { nomineeLabel: { contains: search, mode: 'insensitive' } },
            { nomineeSubtitle: { contains: search, mode: 'insensitive' } },
            { anime: { titleRomaji: { contains: search, mode: 'insensitive' } } },
            { anime: { titleEnglish: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const sugWhere: Prisma.NominationSuggestionWhereInput = {
    ...(categoryId ? { categoryId } : {}),
    ...(suggestionStatus && suggestionStatus !== 'ALL'
      ? { status: suggestionStatus as 'PENDING' | 'APPROVED' | 'REJECTED' }
      : {}),
  };

  const [nominations, suggestions] = await Promise.all([
    prisma.nomination.findMany({
      where: nomWhere,
      orderBy: [{ category: { sortOrder: 'asc' } }, { approvedAt: 'desc' }],
      include: {
        category: {
          select: { id: true, name: true, groupName: true, nomineeType: true, active: true },
        },
        anime: {
          select: {
            id: true,
            titleEnglish: true,
            titleRomaji: true,
            coverImageUrl: true,
            format: true,
            releaseYear: true,
            eligibility: { select: { status: true } },
          },
        },
        character: { select: { id: true, name: true, imageUrl: true } },
        studio: { select: { id: true, name: true, imageUrl: true } },
        musicTrack: { select: { id: true, title: true, artist: true, coverImageUrl: true } },
        episode: { select: { id: true, episodeNumber: true, title: true, airDate: true, thumbnailUrl: true } },
        _count: { select: { votes: true } },
      },
    }),
    prisma.nominationSuggestion.findMany({
      where: sugWhere,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      include: {
        user: { select: { id: true, username: true } },
        category: { select: { id: true, name: true, groupName: true } },
        anime: {
          select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true },
        },
      },
    }),
  ]);

  return NextResponse.json({ nominations, suggestions });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('nominations:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const { ipAddress, userAgent } = extractRequestMeta(request);

  // Bulk nominate all eligible (or selected eligible) anime into a category
  if (body && (body.nominateAllEligible === true || Array.isArray(body.animeIds))) {
    const parsed = bulkNominateEligibleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const category = await prisma.awardCategory.findUnique({
      where: { id: parsed.data.categoryId },
    });
    if (!category) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }

    let eligibleAnime;
    if (parsed.data.animeIds && parsed.data.animeIds.length > 0) {
      eligibleAnime = await prisma.anime.findMany({
        where: {
          id: { in: parsed.data.animeIds },
          eligibility: { status: 'ELIGIBLE' },
        },
        select: {
          id: true,
          titleEnglish: true,
          titleRomaji: true,
          format: true,
          releaseSeason: true,
          releaseYear: true,
          coverImageUrl: true,
        },
      });
    } else {
      const found = await findAllEligibleCandidatesForCategory(
        category.id,
        parsed.data.formatFilter
      );
      eligibleAnime = found?.candidates || [];
    }

    if (eligibleAnime.length === 0) {
      return NextResponse.json(
        { error: 'No eligible (APPROVED) anime matched this selection.' },
        { status: 400 }
      );
    }

    const existingActive = await prisma.nomination.findMany({
      where: { categoryId: category.id, removedAt: null, animeId: { not: null } },
      select: { animeId: true },
    });
    const existingSet = new Set(existingActive.map((n) => n.animeId));

    const toCreate = eligibleAnime.filter((a) => !existingSet.has(a.id));

    const created = await prisma.$transaction(async (tx) => {
      const inserted = [];
      for (const anime of toCreate) {
        const label = anime.titleEnglish || anime.titleRomaji;
        const subtitle = [anime.format, anime.releaseSeason, anime.releaseYear]
          .filter(Boolean)
          .join(' · ');
        const nom = await tx.nomination.create({
          data: {
            categoryId: category.id,
            animeId: anime.id,
            nomineeLabel: label,
            nomineeSubtitle: subtitle || null,
            imageUrl: anime.coverImageUrl || null,
            approvedBy: guard.auth.user.id,
          },
        });
        inserted.push(nom);
      }

      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'NOMINATION_BULK_CREATE',
          entityType: 'NOMINATION',
          entityId: category.id,
          summary: `Added ${inserted.length} eligible nominations to "${category.name}" (${eligibleAnime.length - inserted.length} duplicates skipped).`,
          after: { categoryId: category.id, addedCount: inserted.length },
          ipAddress,
          userAgent,
        },
        tx
      );
      return inserted;
    });

    return NextResponse.json(
      {
        createdCount: created.length,
        skippedDuplicates: eligibleAnime.length - created.length,
        nominations: created,
      },
      { status: 201 }
    );
  }

  // Single nomination creation
  const parsed = nominationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const category = await prisma.awardCategory.findUnique({ where: { id: data.categoryId } });
  if (!category) {
    return NextResponse.json({ error: 'Award category not found.' }, { status: 404 });
  }

  let resolvedImageUrl = data.imageUrl ?? null;
  let resolvedSubtitle = data.nomineeSubtitle ?? null;

  if (data.animeId) {
    const anime = await prisma.anime.findUnique({
      where: { id: data.animeId },
      include: { eligibility: true },
    });
    if (!anime) {
      return NextResponse.json({ error: 'Referenced anime not found.' }, { status: 404 });
    }
    if (anime.eligibility?.status !== 'ELIGIBLE') {
      return NextResponse.json(
        { error: 'Only APPROVED (ELIGIBLE) anime can be nominated.' },
        { status: 400 }
      );
    }
    if (!resolvedImageUrl) resolvedImageUrl = anime.coverImageUrl || null;
    if (!resolvedSubtitle) {
      resolvedSubtitle = [anime.format, anime.releaseSeason, anime.releaseYear]
        .filter(Boolean)
        .join(' · ') || null;
    }
  }

  // Prevent invalid duplicate active nominations in the same category
  const duplicateConditions: Prisma.NominationWhereInput[] = [
    { nomineeLabel: { equals: data.nomineeLabel, mode: 'insensitive' } },
  ];
  if (data.animeId && category.nomineeType === 'ANIME') {
    duplicateConditions.push({ animeId: data.animeId });
  }
  if (data.characterId) duplicateConditions.push({ characterId: data.characterId });
  if (data.voiceActorId) duplicateConditions.push({ voiceActorId: data.voiceActorId });
  if (data.musicTrackId) duplicateConditions.push({ musicTrackId: data.musicTrackId });
  if (data.studioId) duplicateConditions.push({ studioId: data.studioId });
  if (data.staffId) duplicateConditions.push({ staffId: data.staffId });

  const duplicate = await prisma.nomination.findFirst({
    where: {
      categoryId: data.categoryId,
      removedAt: null,
      OR: duplicateConditions,
    },
  });
  if (duplicate) {
    return NextResponse.json(
      { error: `Duplicate active nomination "${duplicate.nomineeLabel}" already exists in this category.` },
      { status: 409 }
    );
  }

  const nomination = await prisma.$transaction(async (tx) => {
    const created = await tx.nomination.create({
      data: {
        categoryId: data.categoryId,
        animeId: data.animeId ?? null,
        characterId: data.characterId ?? null,
        voiceActorId: data.voiceActorId ?? null,
        musicTrackId: data.musicTrackId ?? null,
        studioId: data.studioId ?? null,
        staffId: data.staffId ?? null,
        episodeId: data.episodeId ?? null,
        nomineeLabel: data.nomineeLabel,
        nomineeSubtitle: resolvedSubtitle,
        imageUrl: resolvedImageUrl,
        description: data.description ?? null,
        reason: data.reason ?? null,
        sourceName: data.sourceName ?? null,
        sourceUrl: data.sourceUrl ?? null,
        verificationStatus: data.verificationStatus ?? 'UNVERIFIED',
        metadata: data.metadata ? (data.metadata as Prisma.InputJsonValue) : undefined,
        sourceSuggestionId: data.sourceSuggestionId ?? null,
        approvedBy: guard.auth.user.id,
      },
    });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'NOMINATION_CREATE',
        entityType: 'NOMINATION',
        entityId: created.id,
        summary: `Nominated "${created.nomineeLabel}" in "${category.name}".`,
        after: created,
        ipAddress,
        userAgent,
      },
      tx
    );
    return created;
  });

  return NextResponse.json({ nomination }, { status: 201 });
}

const patchNominationSchema = z.object({
  id: z.string().uuid().optional(),
  suggestionId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  nomineeLabel: z.string().trim().min(1).max(300).optional(),
  nomineeSubtitle: z.string().trim().max(300).nullable().optional(),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  reason: z.string().trim().max(2000).nullable().optional(),
  sourceName: z.string().trim().max(200).nullable().optional(),
  sourceUrl: z.string().trim().max(1000).nullable().optional(),
  verificationStatus: z.enum(['VERIFIED', 'UNVERIFIED', 'NEEDS_CORRECTION']).optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
  remove: z.boolean().optional(),
  restore: z.boolean().optional(),
  removedReason: z.string().trim().max(500).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  const guard = await requireAdminApi('nominations:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const { ipAddress, userAgent } = extractRequestMeta(request);

  // Review community nomination suggestion
  if (body?.suggestionId) {
    const parsed = suggestionReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const suggestion = await prisma.nominationSuggestion.findUnique({
      where: { id: body.suggestionId },
      include: {
        category: true,
        anime: { select: { coverImageUrl: true, format: true, releaseYear: true } },
      },
    });
    if (!suggestion) {
      return NextResponse.json({ error: 'Suggestion not found.' }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedSuggestion = await tx.nominationSuggestion.update({
        where: { id: suggestion.id },
        data: {
          status: parsed.data.status,
          reviewNote: parsed.data.reviewNote ?? null,
          reviewedBy: guard.auth.user.id,
          reviewedAt: new Date(),
        },
      });

      let createdNomination = null;
      if (parsed.data.status === 'APPROVED' && parsed.data.createNominationOnApprove !== false) {
        const dup = await tx.nomination.findFirst({
          where: {
            categoryId: suggestion.categoryId,
            removedAt: null,
            OR: [
              { nomineeLabel: { equals: suggestion.nomineeLabel, mode: 'insensitive' } },
              ...(suggestion.animeId && suggestion.category.nomineeType === 'ANIME'
                ? [{ animeId: suggestion.animeId }]
                : []),
            ],
          },
        });
        if (!dup) {
          createdNomination = await tx.nomination.create({
            data: {
              categoryId: suggestion.categoryId,
              animeId: suggestion.animeId,
              characterId: suggestion.characterId,
              voiceActorId: suggestion.voiceActorId,
              musicTrackId: suggestion.musicTrackId,
              studioId: suggestion.studioId,
              staffId: suggestion.staffId,
              nomineeLabel: suggestion.nomineeLabel,
              nomineeSubtitle: suggestion.anime
                ? [suggestion.anime.format, suggestion.anime.releaseYear].filter(Boolean).join(' · ') || null
                : null,
              imageUrl: parsed.data.imageUrl || suggestion.anime?.coverImageUrl || null,
              sourceSuggestionId: suggestion.id,
              approvedBy: guard.auth.user.id,
            },
          });
        }
      }

      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'SUGGESTION_REVIEW',
          entityType: 'NOMINATION_SUGGESTION',
          entityId: suggestion.id,
          summary: `${parsed.data.status} suggestion "${suggestion.nomineeLabel}" for "${suggestion.category.name}".`,
          before: { status: suggestion.status },
          after: { status: updatedSuggestion.status, createdNominationId: createdNomination?.id || null },
          ipAddress,
          userAgent,
        },
        tx
      );

      return { suggestion: updatedSuggestion, createdNomination };
    });

    return NextResponse.json(result);
  }

  const parsed = patchNominationSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: 'Valid nomination ID and payload required.' }, { status: 400 });
  }

  const existing = await prisma.nomination.findUnique({ where: { id: parsed.data.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Nomination not found.' }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.nomination.update({
      where: { id: existing.id },
      data: {
        categoryId: parsed.data.categoryId ?? existing.categoryId,
        nomineeLabel: parsed.data.nomineeLabel ?? existing.nomineeLabel,
        nomineeSubtitle:
          parsed.data.nomineeSubtitle !== undefined
            ? parsed.data.nomineeSubtitle
            : existing.nomineeSubtitle,
        imageUrl: parsed.data.imageUrl !== undefined ? parsed.data.imageUrl : existing.imageUrl,
        description:
          parsed.data.description !== undefined ? parsed.data.description : existing.description,
        reason: parsed.data.reason !== undefined ? parsed.data.reason : existing.reason,
        sourceName:
          parsed.data.sourceName !== undefined ? parsed.data.sourceName : existing.sourceName,
        sourceUrl:
          parsed.data.sourceUrl !== undefined ? parsed.data.sourceUrl : existing.sourceUrl,
        verificationStatus: parsed.data.verificationStatus ?? existing.verificationStatus,
        metadata:
          parsed.data.metadata !== undefined
            ? (parsed.data.metadata as Prisma.InputJsonValue)
            : existing.metadata ?? undefined,
        removedAt: parsed.data.remove
          ? new Date()
          : parsed.data.restore
            ? null
            : existing.removedAt,
        removedReason: parsed.data.remove
          ? parsed.data.removedReason ?? 'Removed by administrator'
          : parsed.data.restore
            ? null
            : existing.removedReason,
      },
    });

    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: parsed.data.remove
          ? 'NOMINATION_REMOVE'
          : parsed.data.restore
            ? 'NOMINATION_RESTORE'
            : 'NOMINATION_UPDATE',
        entityType: 'NOMINATION',
        entityId: existing.id,
        summary: `Updated nomination "${next.nomineeLabel}".`,
        before: existing,
        after: next,
        ipAddress,
        userAgent,
      },
      tx
    );
    return next;
  });

  return NextResponse.json({ nomination: updated });
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAdminApi('nominations:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const id = request.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Nomination id is required.' }, { status: 400 });
  }

  const existing = await prisma.nomination.findUnique({
    where: { id },
    include: { _count: { select: { votes: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Nomination not found.' }, { status: 404 });
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);

  if (existing._count.votes > 0) {
    // Preserve vote integrity: soft-remove only when votes exist
    const softRemoved = await prisma.$transaction(async (tx) => {
      const updated = await tx.nomination.update({
        where: { id: existing.id },
        data: { removedAt: new Date(), removedReason: 'Removed by administrator (votes preserved)' },
      });
      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'NOMINATION_REMOVE',
          entityType: 'NOMINATION',
          entityId: existing.id,
          summary: `Soft-removed nomination "${existing.nomineeLabel}" (${existing._count.votes} cast votes preserved).`,
          ipAddress,
          userAgent,
        },
        tx
      );
      return updated;
    });
    return NextResponse.json({ removed: true, softRemoved: true, nomination: softRemoved });
  }

  await prisma.$transaction(async (tx) => {
    await tx.nomination.delete({ where: { id: existing.id } });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'NOMINATION_DELETE',
        entityType: 'NOMINATION',
        entityId: existing.id,
        summary: `Deleted nomination "${existing.nomineeLabel}".`,
        before: existing,
        ipAddress,
        userAgent,
      },
      tx
    );
  });

  return NextResponse.json({ removed: true, softRemoved: false });
}

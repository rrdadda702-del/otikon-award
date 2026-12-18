import { NomineeType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  DEFAULT_VOTING_CLOSES_AT,
  EDITION_NAME,
  EDITION_YEAR,
  ELIGIBILITY_END,
  ELIGIBILITY_START,
  OFFICIAL_2026_CATEGORIES,
} from '@/lib/constants';
import { recordAuditLog } from './audit';

export interface DefaultCategorySeed {
  slug: string;
  name: string;
  groupName: string;
  nomineeType: NomineeType;
  description: string;
  eligibilityRequirements: string;
  sortOrder: number;
}

export const OTIKON_2026_DEFAULT_CATEGORIES: DefaultCategorySeed[] = OFFICIAL_2026_CATEGORIES.map(
  (c) => ({
    ...c,
    eligibilityRequirements:
      c.nomineeType === 'ANIME'
        ? 'Must hold APPROVED (ELIGIBLE) status for 2026.'
        : `Linked to an APPROVED (ELIGIBLE) 2026 anime (${c.nomineeType}).`,
  })
);

export async function initializeOtikon2026Edition(
  adminId: string,
  ipAddress?: string | null,
  userAgent?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const edition = await tx.awardEdition.upsert({
      where: { year: EDITION_YEAR },
      create: {
        year: EDITION_YEAR,
        name: EDITION_NAME,
        eligibilityStart: ELIGIBILITY_START,
        eligibilityEnd: ELIGIBILITY_END,
        votingOpensAt: null,
        votingClosesAt: DEFAULT_VOTING_CLOSES_AT,
        votingManuallyClosed: false,
      },
      update: {},
    });

    let createdCategories = 0;
    for (const cat of OTIKON_2026_DEFAULT_CATEGORIES) {
      const existing = await tx.awardCategory.findUnique({
        where: { editionId_slug: { editionId: edition.id, slug: cat.slug } },
      });
      if (!existing) {
        await tx.awardCategory.create({
          data: {
            editionId: edition.id,
            slug: cat.slug,
            name: cat.name,
            groupName: cat.groupName,
            description: cat.description,
            eligibilityRequirements: cat.eligibilityRequirements,
            nomineeType: cat.nomineeType,
            sortOrder: cat.sortOrder,
            active: true,
          },
        });
        createdCategories++;
      }
    }

    await recordAuditLog(
      {
        adminId,
        action: 'EDITION_INITIALIZE',
        entityType: 'AWARD_EDITION',
        entityId: edition.id,
        summary: `Initialized OTIKON 2026 edition (${createdCategories} categories created).`,
        ipAddress,
        userAgent,
      },
      tx
    );

    return { edition, createdCategories };
  });
}

export async function findAllEligibleCandidatesForCategory(
  categoryId: string,
  formatFilter?: string
) {
  const category = await prisma.awardCategory.findUnique({
    where: { id: categoryId },
    include: {
      nominations: {
        where: { removedAt: null },
        select: {
          animeId: true,
          characterId: true,
          voiceActorId: true,
          musicTrackId: true,
          studioId: true,
          staffId: true,
        },
      },
    },
  });
  if (!category) return null;

  const existingAnimeIds = new Set(
    category.nominations.map((n) => n.animeId).filter((v): v is string => Boolean(v))
  );

  // Match category slug heuristics if applicable, while never artificially limiting count to 4-5.
  const effectiveFormat =
    formatFilter ||
    (category.slug === 'best-anime-movie' ? 'MOVIE' : undefined);

  const animeWhere: Record<string, unknown> = {
    isRecap: false,
    eligibility: { status: 'ELIGIBLE' },
  };
  if (effectiveFormat) {
    animeWhere.format = effectiveFormat;
  } else if (category.slug === 'best-new-anime') {
    animeWhere.eligibility = { status: 'ELIGIBLE', has2026Premiere: true };
  } else if (category.slug === 'best-continuing-anime') {
    animeWhere.eligibility = { status: 'ELIGIBLE', has2026Episodes: true, has2026Premiere: false };
  } else if (category.slug === 'best-original-anime') {
    animeWhere.sourceMaterial = { equals: 'ORIGINAL', mode: 'insensitive' };
  }

  const eligibleAnime = await prisma.anime.findMany({
    where: animeWhere,
    orderBy: [{ averageScore: 'desc' }, { popularity: 'desc' }, { titleRomaji: 'asc' }],
    select: {
      id: true,
      aniListId: true,
      malId: true,
      titleEnglish: true,
      titleRomaji: true,
      titleJapanese: true,
      format: true,
      releaseYear: true,
      releaseSeason: true,
      coverImageUrl: true,
      averageScore: true,
      popularity: true,
      eligibility: {
        select: { status: true, has2026Premiere: true, has2026Episodes: true },
      },
    },
  });

  // Fallback: if category-specific heuristic (like has2026Premiere or sourceMaterial) returned 0,
  // also return all ELIGIBLE non-recap anime so administrators can review & nominate everything that looks eligible.
  const candidates =
    eligibleAnime.length > 0
      ? eligibleAnime
      : await prisma.anime.findMany({
          where: { isRecap: false, eligibility: { status: 'ELIGIBLE' } },
          orderBy: [{ averageScore: 'desc' }, { popularity: 'desc' }, { titleRomaji: 'asc' }],
          select: {
            id: true,
            aniListId: true,
            malId: true,
            titleEnglish: true,
            titleRomaji: true,
            titleJapanese: true,
            format: true,
            releaseYear: true,
            releaseSeason: true,
            coverImageUrl: true,
            averageScore: true,
            popularity: true,
            eligibility: {
              select: { status: true, has2026Premiere: true, has2026Episodes: true },
            },
          },
        });

  return {
    category,
    candidates: candidates.map((a) => ({
      ...a,
      alreadyNominated: existingAnimeIds.has(a.id),
      displayTitle: a.titleEnglish || a.titleRomaji,
    })),
  };
}

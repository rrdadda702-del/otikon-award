import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { normalizeEligibilityStatus } from '@/lib/admin/eligibility';
import { animePayloadSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi('anime:read');
  if (guard.errorResponse) return guard.errorResponse;

  const params = request.nextUrl.searchParams;
  const search = (params.get('search') || '').trim();
  const yearParam = params.get('year');
  const format = (params.get('format') || '').trim().toUpperCase();
  const season = (params.get('season') || '').trim().toUpperCase();
  const genre = (params.get('genre') || '').trim();
  const eligibilityParam = (params.get('eligibility') || '').trim().toUpperCase();
  const sortBy = params.get('sortBy') || 'updatedAt';
  const sortOrder = params.get('sortOrder') === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Number(params.get('page') || 1));
  const pageSize = Math.max(1, Math.min(100, Number(params.get('pageSize') || 24)));

  const andConditions: Prisma.AnimeWhereInput[] = [];

  if (search) {
    const num = /^\d+$/.test(search) ? Number(search) : null;
    andConditions.push({
      OR: [
        { titleEnglish: { contains: search, mode: 'insensitive' } },
        { titleRomaji: { contains: search, mode: 'insensitive' } },
        { titleJapanese: { contains: search, mode: 'insensitive' } },
        { alternativeTitles: { some: { title: { contains: search, mode: 'insensitive' } } } },
        ...(num ? [{ aniListId: num }, { malId: num }] : []),
      ],
    });
  }

  if (yearParam && /^\d{4}$/.test(yearParam)) {
    andConditions.push({ releaseYear: Number(yearParam) });
  }
  if (format) {
    andConditions.push({ format });
  }
  if (season) {
    andConditions.push({ releaseSeason: season });
  }
  if (genre) {
    andConditions.push({
      genres: { some: { name: { equals: genre, mode: 'insensitive' } } },
    });
  }
  if (eligibilityParam) {
    const normalized = normalizeEligibilityStatus(eligibilityParam);
    if (normalized === 'NEEDS_REVIEW') {
      andConditions.push({
        OR: [{ eligibility: { is: null } }, { eligibility: { status: 'NEEDS_REVIEW' } }],
      });
    } else {
      andConditions.push({ eligibility: { status: normalized } });
    }
  }

  const where: Prisma.AnimeWhereInput = andConditions.length ? { AND: andConditions } : {};

  let orderBy: Prisma.AnimeOrderByWithRelationInput = { updatedAt: sortOrder };
  switch (sortBy) {
    case 'title':
      orderBy = { titleRomaji: sortOrder };
      break;
    case 'releaseYear':
      orderBy = { releaseYear: sortOrder };
      break;
    case 'averageScore':
      orderBy = { averageScore: sortOrder };
      break;
    case 'popularity':
      orderBy = { popularity: sortOrder };
      break;
    case 'createdAt':
      orderBy = { createdAt: sortOrder };
      break;
    default:
      orderBy = { updatedAt: sortOrder };
  }

  const [total, items, distinctYears, distinctGenres] = await Promise.all([
    prisma.anime.count({ where }),
    prisma.anime.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        genres: { select: { name: true, kind: true } },
        eligibility: true,
        _count: {
          select: {
            nominations: { where: { removedAt: null } },
          },
        },
      },
    }),
    prisma.anime.findMany({
      where: { releaseYear: { not: null } },
      distinct: ['releaseYear'],
      select: { releaseYear: true },
      orderBy: { releaseYear: 'desc' },
    }),
    prisma.animeGenre.findMany({
      distinct: ['name'],
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return NextResponse.json({
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    filters: {
      years: distinctYears.map((y) => y.releaseYear).filter((y): y is number => y !== null),
      genres: distinctGenres.map((g) => g.name),
    },
  });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('anime:write');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = animePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Duplicate prevention checks
  if (data.aniListId) {
    const dupAni = await prisma.anime.findUnique({
      where: { aniListId: data.aniListId },
      select: { id: true, titleRomaji: true },
    });
    if (dupAni) {
      return NextResponse.json(
        { error: `Duplicate AniList ID #${data.aniListId} already exists (${dupAni.titleRomaji}).` },
        { status: 409 }
      );
    }
  }
  if (data.malId) {
    const dupMal = await prisma.anime.findUnique({
      where: { malId: data.malId },
      select: { id: true, titleRomaji: true },
    });
    if (dupMal) {
      return NextResponse.json(
        { error: `Duplicate MAL ID #${data.malId} already exists (${dupMal.titleRomaji}).` },
        { status: 409 }
      );
    }
  }

  if (!data.allowDuplicateTitle) {
    const titleDuplicate = await prisma.anime.findFirst({
      where: {
        AND: [
          {
            OR: [
              { titleRomaji: { equals: data.titleRomaji, mode: 'insensitive' } },
              ...(data.titleEnglish
                ? [{ titleEnglish: { equals: data.titleEnglish, mode: 'insensitive' as const } }]
                : []),
            ],
          },
          ...(data.releaseYear ? [{ releaseYear: data.releaseYear }] : []),
          ...(data.format ? [{ format: data.format }] : []),
        ],
      },
      select: { id: true, titleRomaji: true, releaseYear: true, format: true },
    });
    if (titleDuplicate) {
      return NextResponse.json(
        {
          error: `Potential duplicate anime detected: "${titleDuplicate.titleRomaji}" (${titleDuplicate.releaseYear || 'Year N/A'}, ${titleDuplicate.format || 'Format N/A'}). Confirm allowDuplicateTitle if intentional.`,
          duplicateId: titleDuplicate.id,
        },
        { status: 409 }
      );
    }
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);

  const created = await prisma.$transaction(async (tx) => {
    const anime = await tx.anime.create({
      data: {
        aniListId: data.aniListId ?? null,
        malId: data.malId ?? null,
        titleEnglish: data.titleEnglish ?? null,
        titleRomaji: data.titleRomaji,
        titleJapanese: data.titleJapanese ?? null,
        synopsis: data.synopsis ?? null,
        format: data.format ? data.format.toUpperCase() : null,
        status: data.status ? data.status.toUpperCase() : null,
        releaseYear: data.releaseYear ?? null,
        releaseSeason: data.releaseSeason ? data.releaseSeason.toUpperCase() : null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        announcedEpisodes: data.announcedEpisodes ?? null,
        confirmedEpisodes: data.confirmedEpisodes ?? null,
        duration: data.duration ?? null,
        demographics: data.demographics ?? null,
        ageClassification: data.ageClassification ?? null,
        sourceMaterial: data.sourceMaterial ?? null,
        originalCreator: data.originalCreator ?? null,
        officialWebsite: data.officialWebsite ?? null,
        trailerUrl: data.trailerUrl ?? null,
        coverImageUrl: data.coverImageUrl ?? null,
        bannerImageUrl: data.bannerImageUrl ?? null,
        averageScore: data.averageScore ?? null,
        popularity: data.popularity ?? null,
        isRecap: data.isRecap ?? false,
        dataSource: 'MANUAL_ADMIN',
        verificationStatus: data.verificationStatus ?? 'VERIFIED',
      },
    });

    if (data.genres && data.genres.length > 0) {
      await tx.animeGenre.createMany({
        data: [...new Set(data.genres.map((g) => g.trim()).filter(Boolean))].map((name) => ({
          animeId: anime.id,
          name,
          kind: 'GENRE',
        })),
        skipDuplicates: true,
      });
    }

    await tx.animeEligibility.create({
      data: {
        animeId: anime.id,
        status: 'NEEDS_REVIEW',
        reason: 'Manually added by administrator; awaiting eligibility decision.',
      },
    });

    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ANIME_CREATE',
        entityType: 'ANIME',
        entityId: anime.id,
        summary: `Added anime "${anime.titleEnglish || anime.titleRomaji}".`,
        after: {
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

    return anime;
  });

  return NextResponse.json({ anime: created }, { status: 201 });
}

const bulkDeleteSchema = z.object({
  animeIds: z.array(z.string().uuid()).min(1).max(200),
  confirmation: z.literal('CONFIRM_BULK_DELETE'),
});

export async function DELETE(request: NextRequest) {
  const guard = await requireAdminApi('anime:bulk_delete');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = bulkDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Explicit bulk delete confirmation and valid anime IDs are required.' },
      { status: 400 }
    );
  }

  const protectedNominations = await prisma.nomination.count({
    where: {
      animeId: { in: parsed.data.animeIds },
      removedAt: null,
      votes: { some: {} },
    },
  });
  if (protectedNominations > 0) {
    return NextResponse.json(
      { error: 'Cannot bulk-delete anime that have active nominations with cast votes.' },
      { status: 409 }
    );
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);
  const targets = await prisma.anime.findMany({
    where: { id: { in: parsed.data.animeIds } },
    select: { id: true, titleRomaji: true, aniListId: true },
  });

  const deleted = await prisma.$transaction(async (tx) => {
    const res = await tx.anime.deleteMany({
      where: { id: { in: parsed.data.animeIds } },
    });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'ANIME_BULK_DELETE',
        entityType: 'ANIME',
        entityId: null,
        summary: `Bulk deleted ${res.count} anime records.`,
        before: targets,
        ipAddress,
        userAgent,
      },
      tx
    );
    return res.count;
  });

  return NextResponse.json({ deletedCount: deleted });
}

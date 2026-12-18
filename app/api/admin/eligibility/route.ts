import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta } from '@/lib/admin/audit';
import {
  applyEligibilityDecision,
  getEligibilityDisplayStatus,
  normalizeEligibilityStatus,
} from '@/lib/admin/eligibility';
import { eligibilityReviewSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi('eligibility:review');
  if (guard.errorResponse) return guard.errorResponse;

  const params = request.nextUrl.searchParams;
  const statusParam = (params.get('status') || '').trim().toUpperCase();
  const search = (params.get('search') || '').trim();
  const format = (params.get('format') || '').trim().toUpperCase();
  const season = (params.get('season') || '').trim().toUpperCase();
  const yearParam = params.get('year');
  const page = Math.max(1, Number(params.get('page') || 1));
  const pageSize = Math.max(1, Math.min(100, Number(params.get('pageSize') || 25)));

  const andConditions: Prisma.AnimeWhereInput[] = [];

  if (statusParam && statusParam !== 'ALL') {
    const normalized = normalizeEligibilityStatus(statusParam);
    if (normalized === 'NEEDS_REVIEW') {
      andConditions.push({
        OR: [{ eligibility: { is: null } }, { eligibility: { status: 'NEEDS_REVIEW' } }],
      });
    } else {
      andConditions.push({ eligibility: { status: normalized } });
    }
  }

  if (search) {
    const num = /^\d+$/.test(search) ? Number(search) : null;
    andConditions.push({
      OR: [
        { titleEnglish: { contains: search, mode: 'insensitive' } },
        { titleRomaji: { contains: search, mode: 'insensitive' } },
        { titleJapanese: { contains: search, mode: 'insensitive' } },
        ...(num ? [{ aniListId: num }, { malId: num }] : []),
      ],
    });
  }
  if (format) andConditions.push({ format });
  if (season) andConditions.push({ releaseSeason: season });
  if (yearParam && /^\d{4}$/.test(yearParam)) {
    andConditions.push({ releaseYear: Number(yearParam) });
  }

  const where: Prisma.AnimeWhereInput = andConditions.length ? { AND: andConditions } : {};

  const [
    total,
    items,
    needsReviewCount,
    noRowCount,
    approvedCount,
    rejectedCount,
    provisionalCount,
    delayedCount,
    recentHistory,
  ] = await Promise.all([
    prisma.anime.count({ where }),
    prisma.anime.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        eligibility: {
          include: {
            reviewer: { select: { id: true, username: true, role: true } },
          },
        },
        genres: { select: { name: true } },
      },
    }),
    prisma.animeEligibility.count({ where: { status: 'NEEDS_REVIEW' } }),
    prisma.anime.count({ where: { eligibility: { is: null } } }),
    prisma.animeEligibility.count({ where: { status: 'ELIGIBLE' } }),
    prisma.animeEligibility.count({ where: { status: 'INELIGIBLE' } }),
    prisma.animeEligibility.count({ where: { status: 'PROVISIONAL' } }),
    prisma.animeEligibility.count({ where: { status: 'DELAYED' } }),
    prisma.eligibilityHistory.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true } },
        reviewer: { select: { id: true, username: true, role: true } },
      },
    }),
  ]);

  return NextResponse.json({
    items: items.map((a) => ({
      ...a,
      displayEligibilityStatus: getEligibilityDisplayStatus(a.eligibility?.status),
    })),
    counts: {
      NEEDS_REVIEW: needsReviewCount + noRowCount,
      APPROVED: approvedCount,
      REJECTED: rejectedCount,
      PROVISIONAL: provisionalCount,
      DELAYED: delayedCount,
    },
    recentHistory,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('eligibility:review');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = eligibilityReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);
  const result = await applyEligibilityDecision({
    animeIds: parsed.data.animeIds,
    status: parsed.data.status,
    reason: parsed.data.reason,
    has2026Premiere: parsed.data.has2026Premiere,
    has2026Episodes: parsed.data.has2026Episodes,
    isRecap: parsed.data.isRecap,
    adminId: guard.auth.user.id,
    ipAddress,
    userAgent,
  });

  if (result.updatedCount === 0) {
    return NextResponse.json({ error: 'No matching anime records found.' }, { status: 404 });
  }

  return NextResponse.json(result);
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET() {
  const guard = await requireAdminApi('dashboard:read');
  if (guard.errorResponse) return guard.errorResponse;

  const dbStart = Date.now();
  let dbConnected = true;
  let dbLatencyMs = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbConnected = false;
  }

  const [
    totalAnime,
    approvedAnime,
    rejectedAnime,
    provisionalAnime,
    delayedAnime,
    needsReviewExplicit,
    noEligibilityRow,
    totalUsers,
    totalNominations,
    totalVotes,
    totalCategories,
    activeCategories,
    pendingSuggestions,
    recentActivity,
    latestImportJob,
    latestBackup,
    formatGroups,
    seasonGroups,
    categorySummary,
  ] = await Promise.all([
    prisma.anime.count(),
    prisma.animeEligibility.count({ where: { status: 'ELIGIBLE' } }),
    prisma.animeEligibility.count({ where: { status: 'INELIGIBLE' } }),
    prisma.animeEligibility.count({ where: { status: 'PROVISIONAL' } }),
    prisma.animeEligibility.count({ where: { status: 'DELAYED' } }),
    prisma.animeEligibility.count({ where: { status: 'NEEDS_REVIEW' } }),
    prisma.anime.count({ where: { eligibility: { is: null } } }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.nomination.count({ where: { removedAt: null } }),
    prisma.vote.count(),
    prisma.awardCategory.count(),
    prisma.awardCategory.count({ where: { active: true } }),
    prisma.nominationSuggestion.count({ where: { status: 'PENDING' } }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 12,
    }),
    prisma.importJob.findFirst({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        source: true,
        mode: true,
        season: true,
        format: true,
        status: true,
        importedCount: true,
        createdCount: true,
        updatedCount: true,
        conflictCount: true,
        errorCount: true,
        createdAt: true,
        completedAt: true,
      },
    }),
    prisma.databaseBackup.findFirst({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        backupType: true,
        status: true,
        sizeBytes: true,
        createdAt: true,
      },
    }),
    prisma.anime.groupBy({
      by: ['format'],
      _count: { _all: true },
    }),
    prisma.anime.groupBy({
      by: ['releaseSeason'],
      _count: { _all: true },
    }),
    prisma.awardCategory.findMany({
      orderBy: [{ sortOrder: 'asc' }],
      take: 10,
      select: {
        id: true,
        name: true,
        groupName: true,
        active: true,
        _count: {
          select: {
            nominations: { where: { removedAt: null } },
            votes: true,
          },
        },
      },
    }),
  ]);

  const awaitingReview = needsReviewExplicit + noEligibilityRow;

  const adminIds = [...new Set(recentActivity.map((a) => a.adminId))];
  const admins = adminIds.length
    ? await prisma.user.findMany({
        where: { id: { in: adminIds } },
        select: { id: true, username: true, role: true },
      })
    : [];
  const adminMap = new Map(admins.map((u) => [u.id, u]));

  return NextResponse.json({
    stats: {
      totalAnime,
      approvedAnime,
      awaitingReview,
      rejectedAnime,
      provisionalAnime,
      delayedAnime,
      totalUsers,
      totalNominations,
      totalVotes,
      totalCategories,
      activeCategories,
      pendingSuggestions,
    },
    charts: {
      eligibility: [
        { label: 'Approved', value: approvedAnime, key: 'ELIGIBLE' },
        { label: 'Needs Review', value: awaitingReview, key: 'NEEDS_REVIEW' },
        { label: 'Rejected', value: rejectedAnime, key: 'INELIGIBLE' },
        { label: 'Provisional', value: provisionalAnime, key: 'PROVISIONAL' },
        { label: 'Delayed', value: delayedAnime, key: 'DELAYED' },
      ],
      formats: formatGroups
        .map((g) => ({ label: g.format || 'UNKNOWN', value: g._count._all }))
        .sort((a, b) => b.value - a.value),
      seasons: seasonGroups
        .map((g) => ({ label: g.releaseSeason || 'UNSPECIFIED', value: g._count._all }))
        .sort((a, b) => b.value - a.value),
      categories: categorySummary.map((c) => ({
        id: c.id,
        name: c.name,
        groupName: c.groupName,
        nominations: c._count.nominations,
        votes: c._count.votes,
      })),
    },
    recentActivity: recentActivity.map((item) => ({
      ...item,
      admin: adminMap.get(item.adminId) || null,
    })),
    health: {
      databaseConnected: dbConnected,
      databaseLatencyMs: dbLatencyMs,
      aniListConfigured: Boolean(process.env.ANILIST_GRAPHQL_URL || 'https://graphql.anilist.co'),
      authSecretConfigured: Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32),
      latestImportJob,
      latestBackup,
    },
  });
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getVotingStatus, requireAdminUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const activeThreshold = new Date(Date.now() - 15 * 60 * 1000);
  const status = await getVotingStatus();

  const [
    totalUsers,
    verifiedUsers,
    activeSessions,
    totalPageViews,
    uniqueVisitorsRaw,
    activeVisitorsRaw,
    totalVotes,
    suggestionsPending,
    suggestionsApproved,
    suggestionsRejected,
    approvedNominations,
    totalAnime,
    totalCharacters,
    totalVoiceActors,
    totalMusicTracks,
    totalStudios,
    totalStaff,
    missingCover,
    missingSynopsis,
    conflictingRecords,
    importFailures,
    votesByCategoryRaw,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, emailVerifiedAt: { not: null } } }),
    prisma.userSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
    prisma.visitorEvent.count({ where: { isTestData: false } }),
    prisma.visitorEvent.groupBy({ by: ['visitorKeyHash'], where: { isTestData: false } }),
    prisma.visitorEvent.groupBy({
      by: ['sessionKeyHash'],
      where: { isTestData: false, createdAt: { gte: activeThreshold } },
    }),
    prisma.vote.count(),
    prisma.nominationSuggestion.count({ where: { status: 'PENDING' } }),
    prisma.nominationSuggestion.count({ where: { status: 'APPROVED' } }),
    prisma.nominationSuggestion.count({ where: { status: 'REJECTED' } }),
    prisma.nomination.count({ where: { removedAt: null } }),
    prisma.anime.count(),
    prisma.character.count(),
    prisma.voiceActor.count(),
    prisma.musicTrack.count(),
    prisma.studio.count(),
    prisma.staff.count(),
    prisma.anime.count({ where: { coverImageUrl: null } }),
    prisma.anime.count({ where: { synopsis: null } }),
    prisma.sourceRecord.count({ where: { conflictFlag: true } }),
    prisma.importJob.count({ where: { status: { in: ['FAILED', 'PARTIAL_FAILURE'] } } }),
    prisma.awardCategory.findMany({
      where: { editionId: status.edition.id, active: true },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        groupName: true,
        _count: { select: { votes: true, nominations: { where: { removedAt: null } } } },
      },
    }),
  ]);

  return NextResponse.json({
    users: { totalUsers, verifiedUsers, activeSessions },
    visitors: {
      totalPageViews,
      uniqueVisitors: uniqueVisitorsRaw.length,
      currentlyActiveVisitors: activeVisitorsRaw.length,
    },
    awards: {
      totalVotes,
      suggestionsPending,
      suggestionsApproved,
      suggestionsRejected,
      totalSuggestions: suggestionsPending + suggestionsApproved + suggestionsRejected,
      approvedNominations,
      votingOpen: status.isOpen,
      votingClosesAt: status.edition.votingClosesAt,
      resultsPublishedAt: status.edition.resultsPublishedAt,
    },
    database: {
      totalAnime,
      totalCharacters,
      totalVoiceActors,
      totalMusicTracks,
      totalStudios,
      totalStaff,
      missingData: missingCover + missingSynopsis,
      missingCover,
      missingSynopsis,
      conflictingRecords,
      importFailures,
    },
    votesByCategory: votesByCategoryRaw.map((c) => ({
      id: c.id,
      name: c.name,
      groupName: c.groupName,
      votes: c._count.votes,
      nominations: c._count.nominations,
    })),
  });
}

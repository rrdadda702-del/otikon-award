import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getVotingStatus } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const [
    status,
    totalAnime,
    eligibleAnime,
    provisionalAnime,
    delayedAnime,
    totalCharacters,
    totalVoiceActors,
    totalMusicTracks,
    totalStudios,
    totalStaff,
    totalCategories,
    totalNominations,
    verifiedUsers,
    totalVotesOverall,
    seasonBreakdown,
    formatBreakdown,
  ] = await Promise.all([
    getVotingStatus(),
    prisma.anime.count(),
    prisma.animeEligibility.count({ where: { status: 'ELIGIBLE' } }),
    prisma.animeEligibility.count({ where: { status: 'PROVISIONAL' } }),
    prisma.animeEligibility.count({ where: { status: 'DELAYED' } }),
    prisma.character.count(),
    prisma.voiceActor.count(),
    prisma.musicTrack.count(),
    prisma.studio.count(),
    prisma.staff.count(),
    prisma.awardCategory.count({ where: { active: true } }),
    prisma.nomination.count({ where: { removedAt: null } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null }, deletedAt: null, suspendedAt: null } }),
    prisma.vote.count(),
    prisma.anime.groupBy({ by: ['releaseSeason'], _count: true, where: { releaseYear: 2026 } }),
    prisma.anime.groupBy({ by: ['format'], _count: true }),
  ]);

  // Notice: Public statistics NEVER expose per-nominee vote counts or standings before publication!
  return NextResponse.json(
    {
      edition: {
        year: status.edition.year,
        name: status.edition.name,
        votingOpensAt: status.edition.votingOpensAt,
        votingClosesAt: status.edition.votingClosesAt,
        isVotingOpen: status.isOpen,
        isResultsPublished: status.isPublished,
      },
      database: {
        totalAnime,
        eligibleAnime,
        provisionalAnime,
        delayedAnime,
        totalCharacters,
        totalVoiceActors,
        totalMusicTracks,
        totalStudios,
        totalStaff,
      },
      awards: {
        totalCategories,
        totalNominations,
        verifiedUsers,
        totalVotesOverall,
      },
      breakdowns: {
        seasons2026: seasonBreakdown.map((s) => ({ season: s.releaseSeason || 'UNKNOWN', count: s._count })),
        formats: formatBreakdown.map((f) => ({ format: f.format || 'UNKNOWN', count: f._count })),
      },
    },
    { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } }
  );
}

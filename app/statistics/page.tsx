import { prisma } from '@/lib/prisma';
import { getVotingStatus } from '@/lib/auth';
import { formatISTDate } from '@/lib/utils';
import { Badge, Card } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export default async function StatisticsPage() {
  const [
    status,
    totalAnime,
    eligibleAnime,
    provisionalAnime,
    delayedAnime,
    totalCharacters,
    totalVoiceActors,
    totalMusic,
    totalStudios,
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
    prisma.awardCategory.count({ where: { active: true } }),
    prisma.nomination.count({ where: { removedAt: null } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null }, deletedAt: null, suspendedAt: null } }),
    prisma.vote.count(),
    prisma.anime.groupBy({ by: ['releaseSeason'], _count: true, where: { releaseYear: 2026 } }),
    prisma.anime.groupBy({ by: ['format'], _count: true }),
  ]);

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-10">
      <div className="space-y-3">
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
          TRANSPARENT PLATFORM METRICS
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">
          Public <em className="text-[#d8b76a] italic font-medium">statistics</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-2xl">
          Aggregate 2026 database coverage and overall participation counters. Per-nominee vote totals remain sealed until
          official publication after {formatISTDate(status.edition.votingClosesAt)}.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">2026 Indexed Anime</div><div className="text-3xl font-bold text-[#d8b76a] mt-2">{totalAnime.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Characters</div><div className="text-3xl font-bold text-[#d8b76a] mt-2">{totalCharacters.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Voice Actors</div><div className="text-3xl font-bold text-[#d8b76a] mt-2">{totalVoiceActors.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Official Nominees</div><div className="text-3xl font-bold text-[#d8b76a] mt-2">{totalNominations.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Music Tracks</div><div className="text-3xl font-bold text-[#f4f0e8] mt-2">{totalMusic.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Animation Studios</div><div className="text-3xl font-bold text-[#f4f0e8] mt-2">{totalStudios.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Verified Voters</div><div className="text-3xl font-bold text-emerald-400 mt-2">{verifiedUsers.toLocaleString()}</div></Card>
        <Card className="p-5"><div className="text-[10px] text-[#8f8a8e] uppercase">Total Ballots Cast</div><div className="text-3xl font-bold text-emerald-400 mt-2">{totalVotesOverall.toLocaleString()}</div></Card>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">2026 Eligibility Status</h2>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between"><span>Approved Eligible</span><Badge tone="green">{eligibleAnime}</Badge></div>
            <div className="flex justify-between"><span>Provisional 2026</span><Badge tone="gold">{provisionalAnime}</Badge></div>
            <div className="flex justify-between"><span>Delayed (2027+)</span><Badge tone="red">{delayedAnime}</Badge></div>
            <div className="flex justify-between"><span>Active Categories</span><Badge>{totalCategories}</Badge></div>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">2026 Seasonal Distribution</h2>
          <div className="space-y-2.5 text-xs">
            {seasonBreakdown.map((s) => (
              <div key={s.releaseSeason || 'UNKNOWN'} className="flex justify-between items-center">
                <span>{s.releaseSeason || 'Non-seasonal / TBA'}</span>
                <span className="font-semibold text-[#d8b76a]">{s._count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold">Format Breakdown</h2>
          <div className="space-y-2.5 text-xs">
            {formatBreakdown.map((f) => (
              <div key={f.format || 'UNKNOWN'} className="flex justify-between items-center">
                <span>{f.format || 'Unknown'}</span>
                <span className="font-semibold text-[#d8b76a]">{f._count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </section>
  );
}

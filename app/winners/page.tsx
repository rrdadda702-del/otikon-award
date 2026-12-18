import Link from 'next/link';
import { Lock, Trophy } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';
import { CATEGORY_GROUPS } from '@/lib/constants';
import { formatISTDate } from '@/lib/utils';
import { Badge, Card } from '@/components/ui/primitives';
import { NomineeArtwork, type NomineeMetadata } from '@/components/NomineeMedia';

export const dynamic = 'force-dynamic';

export default async function WinnersPage() {
  const edition = await getOrCreate2026Edition();

  if (!edition.resultsPublishedAt) {
    return (
      <section className="max-w-4xl mx-auto px-6 py-16">
        <Card className="p-8 sm:p-12 text-center space-y-5 border-[#d8b76a]/40 bg-[linear-gradient(120deg,#14120d,#111116)]">
          <div className="w-12 h-12 rounded-full border border-[#d8b76a]/50 grid place-items-center mx-auto text-[#d8b76a]">
            <Lock className="w-5 h-5" />
          </div>
          <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
            RESULTS_NOT_PUBLISHED
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold">
            2026 Winners Are <em className="text-[#d8b76a] italic font-medium">Sealed</em>
          </h1>
          <p className="text-sm text-[#b5afa8] max-w-xl mx-auto leading-relaxed">
            To protect ballot integrity, live vote totals and rankings are hidden until voting closes on{' '}
            <strong className="text-[#f4f0e8]">{formatISTDate(edition.votingClosesAt)}</strong> and an authorized
            administrator publishes the verified results snapshot.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/vote" className="px-5 py-3 bg-[#d8b76a] text-[#17130c] font-semibold text-xs rounded-sm">
              Cast Your Vote
            </Link>
            <Link href="/awards" className="px-5 py-3 border border-white/20 text-xs rounded-sm">
              Explore Categories
            </Link>
          </div>
        </Card>
      </section>
    );
  }

  const categories = await prisma.awardCategory.findMany({
    where: { editionId: edition.id, active: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      snapshots: {
        where: { publishedAt: { not: null } },
        orderBy: [{ rank: 'asc' }, { voteCount: 'desc' }],
        include: {
          nomination: { select: { metadata: true } },
        },
      },
    },
  });

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-10">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
          <Trophy className="w-3.5 h-3.5" /> OFFICIAL PUBLISHED RESULTS · 2026
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">
          2026 <em className="text-[#d8b76a] italic font-medium">Winners</em>
        </h1>
        <p className="text-xs text-[#a19da0]">
          Published {formatISTDate(edition.resultsPublishedAt)} · Calculated 100% from valid public votes.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {categories.map((cat) => {
          const winners = cat.snapshots.filter((s) => s.isWinner);
          const runnersUp = cat.snapshots.filter((s) => !s.isWinner).slice(0, 5);
          return (
            <Card key={cat.id} className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="gold">{CATEGORY_GROUPS[cat.groupName] || cat.groupName}</Badge>
                <span className="text-xs text-[#a19da0]">
                  {(cat.snapshots[0]?.totalCategoryVotes || 0).toLocaleString()} valid votes
                </span>
              </div>
              <h2 className="font-display text-2xl font-semibold">{cat.name}</h2>

              {winners.length === 0 ? (
                <p className="text-xs text-[#8f8a8e]">No votes recorded in this category.</p>
              ) : (
                <div className="space-y-3">
                  {winners.map((w) => (
                    <div
                      key={w.id}
                      className="p-3 bg-[#d8b76a]/10 border border-[#d8b76a]/50 rounded-sm flex items-center gap-4"
                    >
                      <div className="w-16 shrink-0 rounded-sm overflow-hidden">
                        <NomineeArtwork
                          label={w.nomineeLabel}
                          imageUrl={w.imageUrl}
                          metadata={(w.nomination?.metadata || null) as NomineeMetadata | null}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Badge tone="gold">{w.isTie ? 'SHARED WINNER (TIE)' : 'WINNER'}</Badge>
                        <div className="text-base font-semibold mt-1">{w.nomineeLabel}</div>
                        {w.nomineeSubtitle && <div className="text-xs text-[#a19da0]">{w.nomineeSubtitle}</div>}
                        <div className="text-xs text-[#d8b76a] mt-0.5">
                          {w.voteCount.toLocaleString()} votes · {w.percentage.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {runnersUp.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider text-[#8f8a8e]">Runner-Up Standings</div>
                  {runnersUp.map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-xs text-[#c5c0ba]">
                      <span className="truncate">
                        #{r.rank} · {r.nomineeLabel}
                      </span>
                      <span className="shrink-0 text-[#a19da0]">
                        {r.voteCount} ({r.percentage.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}

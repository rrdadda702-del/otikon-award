import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getVotingStatus } from '@/lib/auth';
import { formatISTDate } from '@/lib/utils';
import { Badge, Card } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [status, spotlightAnime, totalAnime, totalCharacters, totalNominations, totalCategories] =
    await Promise.all([
      getVotingStatus(),
      prisma.anime.findMany({
        where: { coverImageUrl: { not: null }, releaseYear: 2026 },
        orderBy: [{ popularity: 'desc' }, { averageScore: 'desc' }],
        take: 12,
        include: {
          eligibility: { select: { status: true } },
          genres: { where: { kind: 'GENRE' }, take: 2 },
        },
      }),
      prisma.anime.count(),
      prisma.character.count(),
      prisma.nomination.count({ where: { removedAt: null } }),
      prisma.awardCategory.count({ where: { active: true } }),
    ]);

  const featuredAnime = spotlightAnime.length
    ? spotlightAnime
    : await prisma.anime.findMany({
        where: { coverImageUrl: { not: null } },
        orderBy: { popularity: 'desc' },
        take: 12,
        include: {
          eligibility: { select: { status: true } },
          genres: { where: { kind: 'GENRE' }, take: 2 },
        },
      });

  return (
    <div className="animate-fade-up">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-[#28262b] bg-[radial-gradient(ellipse_at_75%_40%,rgba(216,183,106,0.14),transparent_45%),linear-gradient(115deg,#09090d_45%,#15120e_100%)]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-20 lg:py-28 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 z-10">
            <div className="flex items-center gap-3 text-[11px] tracking-[0.28em] text-[#d8b76a] font-semibold uppercase">
              <span className="w-6 h-px bg-[#d8b76a]" />
              THE 2026 ANIME AWARDS
            </div>
            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.95] tracking-tight font-semibold">
              THE YEAR OF <br />
              <em className="text-[#d8b76a] italic font-medium">ANIME.</em>
            </h1>
            <p className="text-[#b5afa8] max-w-xl text-sm sm:text-base leading-relaxed">
              Every story deserves its moment. Explore the comprehensive 2026 anime database, suggest deserving nominees,
              and cast your 100% public vote for the legends of the year.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/vote"
                className="px-6 py-3.5 bg-[#d8b76a] text-[#17130c] font-bold text-xs tracking-wider uppercase hover:bg-[#efd28c] transition-colors rounded-sm"
              >
                Open Voting Ballot ↗
              </Link>
              <Link
                href="/anime"
                className="px-6 py-3.5 border border-[#d8b76a]/50 text-[#d8b76a] font-semibold text-xs tracking-wider uppercase hover:bg-[#d8b76a]/10 transition-colors rounded-sm"
              >
                Explore 2026 Database
              </Link>
              <Link href="/awards" className="text-xs text-[#d4cfc8] hover:text-[#d8b76a] px-2">
                View {totalCategories} Categories →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-8 border-t border-white/10 max-w-2xl">
              <div>
                <div className="text-2xl font-bold text-[#d8b76a]">100%</div>
                <div className="text-[10px] tracking-widest text-[#8c878a] uppercase mt-1">Public Voting</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#d8b76a]">{totalAnime.toLocaleString()}</div>
                <div className="text-[10px] tracking-widest text-[#8c878a] uppercase mt-1">Indexed Anime</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#d8b76a]">{totalNominations.toLocaleString()}</div>
                <div className="text-[10px] tracking-widest text-[#8c878a] uppercase mt-1">Official Nominees</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#d8b76a]">{totalCharacters.toLocaleString()}</div>
                <div className="text-[10px] tracking-widest text-[#8c878a] uppercase mt-1">Characters</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative hidden sm:grid grid-cols-3 gap-3">
            {featuredAnime.slice(0, 6).map((a) => (
              <Link
                key={a.id}
                href={`/anime/${a.id}`}
                className="group relative aspect-[3/4] overflow-hidden rounded-sm border border-white/10 bg-[#14131a]"
              >
                {a.coverImageUrl && (
                  <img
                    src={a.coverImageUrl}
                    alt={a.titleEnglish || a.titleRomaji}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent flex items-end p-2.5">
                  <span className="text-[11px] font-medium leading-snug line-clamp-2 text-[#f4f0e8]">
                    {a.titleEnglish || a.titleRomaji}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* GOVERNANCE BANNER */}
      <section className="border-b border-[#28262b] bg-[#0e0e14]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={status.isOpen ? 'green' : 'amber'}>
              {status.isOpen ? 'Public Voting Open' : status.isPublished ? 'Results Published' : 'Voting Closed / Pending'}
            </Badge>
            <span className="text-[#c5c0ba]">
              Eligibility: <strong className="text-[#f4f0e8]">Jan 1 – Dec 31, 2026</strong> · Deadline:{' '}
              <strong className="text-[#d8b76a]">{formatISTDate(status.edition.votingClosesAt)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/suggestions" className="text-[#d8b76a] hover:underline">
              Suggest a Nominee →
            </Link>
            <Link href="/winners" className="text-[#c5c0ba] hover:text-[#d8b76a]">
              Winners ({status.isPublished ? 'Published' : 'Hidden until close'})
            </Link>
          </div>
        </div>
      </section>

      {/* SPOTLIGHT CATALOGUE */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
              2026 DATABASE SPOTLIGHT
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Featured <em className="text-[#d8b76a] italic font-medium">2026 releases</em>
            </h2>
          </div>
          <Link href="/anime" className="text-xs text-[#d8b76a] hover:underline">
            Browse full 2026 catalogue →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {featuredAnime.map((anime) => (
            <Link
              key={anime.id}
              href={`/anime/${anime.id}`}
              className="group bg-[#111116] border border-white/10 hover:border-[#d8b76a]/50 transition-all rounded-sm overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[3/4] bg-[#18171e] overflow-hidden">
                {anime.coverImageUrl ? (
                  <img
                    src={anime.coverImageUrl}
                    alt={anime.titleEnglish || anime.titleRomaji}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full grid place-items-center text-[#d8b76a] font-serif">OTIKON</div>
                )}
                {anime.averageScore && (
                  <span className="absolute top-2 right-2 bg-[#09090d]/85 text-[#d8b76a] px-2 py-0.5 text-[10px] font-semibold rounded-sm">
                    ★ {anime.averageScore}%
                  </span>
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold leading-snug line-clamp-2 text-[#f4f0e8]">
                    {anime.titleEnglish || anime.titleRomaji}
                  </h3>
                  <p className="text-[10px] text-[#8f8a8e] mt-1">
                    {anime.format || 'TV'} · {anime.releaseSeason || ''} {anime.releaseYear || 2026}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {anime.genres.slice(0, 2).map((g) => (
                    <span key={g.name} className="text-[9px] px-1.5 py-0.5 border border-white/15 text-[#c5c0ba]">
                      {g.name}
                    </span>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 pb-8">
        <Card className="p-8 lg:p-12 bg-[linear-gradient(110deg,#18150f,#111116)] border-[#9b7c3c]/40 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
              TRANSPARENT COMMUNITY GOVERNANCE
            </div>
            <h2 className="font-display text-3xl font-semibold">Your voice shapes anime history.</h2>
            <p className="text-xs sm:text-sm text-[#a19da0] leading-relaxed">
              Register with email verification to suggest official nominees, vote across {totalCategories} categories, and
              help honor the creators behind 2026&apos;s defining anime. Live vote counts stay hidden until official
              publication.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/register"
              className="px-6 py-3.5 bg-[#d8b76a] text-[#17130c] font-bold text-xs uppercase tracking-wider hover:bg-[#efd28c] rounded-sm"
            >
              Join OTIKON ↗
            </Link>
            <Link
              href="/about"
              className="px-6 py-3.5 border border-white/20 text-xs uppercase tracking-wider hover:border-[#d8b76a] rounded-sm"
            >
              Voting Rules
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}

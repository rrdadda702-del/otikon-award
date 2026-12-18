import Link from 'next/link';
import { getAnimeById } from '@/lib/anilist';
import { findAnimeByIdOrAniList } from '@/lib/anime-queries';

export const dynamic = 'force-dynamic';

export default async function AnimeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const dbAnime = await findAnimeByIdOrAniList(id).catch(() => null);

  if (dbAnime) {
    const eligibilityLabel =
      dbAnime.eligibility?.status === 'ELIGIBLE'
        ? 'Approved for 2026 Awards'
        : dbAnime.eligibility?.status === 'INELIGIBLE'
          ? 'Not Eligible'
          : dbAnime.eligibility?.status || 'Needs review';

    return (
      <section
        className="min-h-[calc(100vh-80px)] bg-cover bg-center py-14 px-6 lg:px-12"
        style={{
          backgroundImage: dbAnime.bannerImageUrl
            ? `linear-gradient(90deg, #09090df5 35%, #09090dc2 100%), url(${dbAnime.bannerImageUrl})`
            : undefined,
        }}
      >
        <div className="max-w-[1200px] mx-auto grid md:grid-cols-[280px_1fr] gap-10 items-start">
          <div>
            {dbAnime.coverImageUrl ? (
              <img
                src={dbAnime.coverImageUrl}
                alt={dbAnime.titleEnglish || dbAnime.titleRomaji}
                className="w-full rounded-sm shadow-2xl border border-white/10"
              />
            ) : (
              <div className="aspect-[3/4] bg-[#16151c] border border-white/10 grid place-items-center text-[#d8b76a] font-serif text-4xl">
                O
              </div>
            )}
          </div>

          <div className="space-y-5">
            <Link href="/anime" className="text-xs text-[#d8b76a] hover:underline inline-block">
              ← Anime catalogue
            </Link>
            <div className="text-[10px] tracking-[0.24em] text-[#d8b76a] uppercase font-semibold">
              2026 ANIME DATABASE {dbAnime.aniListId ? `· ANILIST #${dbAnime.aniListId}` : ''}
              {dbAnime.malId ? ` · MAL #${dbAnime.malId}` : ''}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold">
              {dbAnime.titleEnglish || dbAnime.titleRomaji}
            </h1>
            {dbAnime.titleJapanese && (
              <p className="text-sm text-[#a19da0]">{dbAnime.titleJapanese}</p>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-3 py-1.5 bg-white/10 rounded-sm">{dbAnime.format || 'Anime'}</span>
              <span className="px-3 py-1.5 bg-white/10 rounded-sm">
                {dbAnime.releaseSeason || ''} {dbAnime.releaseYear || '2026'}
              </span>
              <span className="px-3 py-1.5 bg-white/10 rounded-sm">
                {dbAnime.confirmedEpisodes ?? dbAnime.announcedEpisodes ?? 'TBA'} episodes
              </span>
              <span className="px-3 py-1.5 bg-white/10 rounded-sm text-[#d8b76a]">
                ★ {dbAnime.averageScore ?? 'N/A'}%
              </span>
              <span className="px-3 py-1.5 border border-[#d8b76a]/50 text-[#d8b76a] rounded-sm">
                {eligibilityLabel}
              </span>
            </div>

            {dbAnime.genres.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {dbAnime.genres.map((g) => (
                  <span
                    key={g.id}
                    className="text-[11px] px-2.5 py-1 border border-white/15 text-[#c5c0ba] rounded-sm"
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            <p className="text-sm text-[#c5c0ba] leading-relaxed max-w-3xl">
              {(dbAnime.synopsis || 'No synopsis available.')
                .replace(/<[^>]*>/g, ' ')
                .replace(/&amp;/g, '&')
                .replace(/&quot;/g, '"')}
            </p>

            <p className="text-xs text-[#8c878a]">
              Eligibility reason:{' '}
              {dbAnime.eligibility?.reason ||
                'Awaiting manual 2026 eligibility confirmation by editorial review.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Fallback to live AniList lookup if numeric ID is not in PostgreSQL yet
  const numericId = Number(id);
  let a: any = null;
  if (Number.isInteger(numericId) && numericId > 0) {
    try {
      a = await getAnimeById(numericId);
    } catch {
      a = null;
    }
  }

  if (!a) {
    return (
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16 space-y-4">
        <h1 className="font-display text-3xl font-semibold">Anime not found</h1>
        <Link href="/anime" className="text-xs text-[#d8b76a] hover:underline">
          ← Back to catalogue
        </Link>
      </section>
    );
  }

  return (
    <section
      className="min-h-[calc(100vh-80px)] bg-cover bg-center py-14 px-6 lg:px-12"
      style={{
        backgroundImage: a.bannerImage
          ? `linear-gradient(90deg, #09090df5 35%, #09090dc2 100%), url(${a.bannerImage})`
          : undefined,
      }}
    >
      <div className="max-w-[1200px] mx-auto grid md:grid-cols-[280px_1fr] gap-10 items-start">
        <img
          className="w-full rounded-sm shadow-2xl border border-white/10"
          src={a.coverImage.extraLarge || a.coverImage.large}
          alt={a.title.english || a.title.romaji}
        />
        <div className="space-y-5">
          <Link href="/anime" className="text-xs text-[#d8b76a] hover:underline inline-block">
            ← Anime catalogue
          </Link>
          <div className="text-[10px] tracking-[0.24em] text-[#d8b76a] uppercase font-semibold">
            2026 ANIME DATABASE · ANILIST ID {a.id}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold">
            {a.title.english || a.title.romaji}
          </h1>
          <p className="text-sm text-[#a19da0]">{a.title.native}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-3 py-1.5 bg-white/10 rounded-sm">{a.format || 'Anime'}</span>
            <span className="px-3 py-1.5 bg-white/10 rounded-sm">
              {a.season || 'Season unknown'} {a.seasonYear || ''}
            </span>
            <span className="px-3 py-1.5 bg-white/10 rounded-sm">
              {a.episodes ?? 'TBA'} episodes
            </span>
            <span className="px-3 py-1.5 bg-white/10 rounded-sm text-[#d8b76a]">
              ★ {a.averageScore ?? 'N/A'}%
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {a.genres?.map((g: string) => (
              <span
                key={g}
                className="text-[11px] px-2.5 py-1 border border-white/15 text-[#c5c0ba] rounded-sm"
              >
                {g}
              </span>
            ))}
          </div>
          <p className="text-sm text-[#c5c0ba] leading-relaxed max-w-3xl">
            {(a.description || 'No synopsis available.')
              .replace(/<[^>]*>/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&quot;/g, '"')}
          </p>
          <p className="text-xs text-[#8c878a]">
            Eligibility status: <b>Needs review</b>. Inclusion in this discovery catalogue does not
            automatically qualify an anime for an award.
          </p>
        </div>
      </div>
    </section>
  );
}

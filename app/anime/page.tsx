import AnimeExplorer from '@/components/AnimeExplorer';

export default function AnimePage() {
  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
      <div className="mb-8">
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          THE 2026 ANIME DATABASE
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-3">
          Anime <em className="text-[#d8b76a] italic font-medium">catalogue</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-3xl leading-relaxed">
          Browse verified and provisional 2026 anime releases, movies, OVAs, ONAs, specials, and continuing series.
          Filter by season, format, and 2026 eligibility status.
        </p>
      </div>
      <AnimeExplorer />
    </section>
  );
}

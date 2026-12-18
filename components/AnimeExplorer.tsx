'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Input, Select } from '@/components/ui/primitives';

type AnimeItem = {
  id: string;
  aniListId: number | null;
  titleEnglish: string | null;
  titleRomaji: string;
  titleJapanese: string | null;
  format: string | null;
  status: string | null;
  releaseSeason: string | null;
  releaseYear: number | null;
  coverImageUrl: string | null;
  averageScore: number | null;
  eligibility: { status: string; isRecap: boolean } | null;
  genres: { name: string }[];
  studioCredits: { studio: { id: string; name: string } }[];
};

const SEASONS = [
  { value: '', label: 'All seasons' },
  { value: 'WINTER', label: 'Winter 2026' },
  { value: 'SPRING', label: 'Spring 2026' },
  { value: 'SUMMER', label: 'Summer 2026' },
  { value: 'FALL', label: 'Fall 2026' },
];

const FORMATS = [
  { value: '', label: 'All formats' },
  { value: 'TV', label: 'TV Series' },
  { value: 'TV_SHORT', label: 'TV Short' },
  { value: 'MOVIE', label: 'Movie' },
  { value: 'OVA', label: 'OVA' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'Special' },
  { value: 'MUSIC', label: 'Music' },
];

const ELIGIBILITIES = [
  { value: '', label: 'All eligibility statuses' },
  { value: 'ELIGIBLE', label: 'Eligible' },
  { value: 'PROVISIONAL', label: 'Provisional' },
  { value: 'NEEDS_REVIEW', label: 'Needs Review' },
  { value: 'DELAYED', label: 'Delayed' },
  { value: 'INELIGIBLE', label: 'Ineligible' },
];

export default function AnimeExplorer() {
  const [items, setItems] = useState<AnimeItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [season, setSeason] = useState('');
  const [format, setFormat] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [sort, setSort] = useState('popularity');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: '24',
      sort,
    });
    if (q.trim()) params.set('q', q.trim());
    if (season) params.set('season', season);
    if (format) params.set('format', format);
    if (eligibility) params.set('eligibility', eligibility);

    fetch(`/api/v1/anime?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [page, q, season, format, eligibility, sort]);

  return (
    <div className="space-y-6">
      <div className="p-5 bg-[#111116] border border-[#28262b] rounded-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Search titles</label>
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="English, Romaji, Japanese, or alternate title..."
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Season</label>
            <Select
              value={season}
              onChange={(e) => {
                setSeason(e.target.value);
                setPage(1);
              }}
            >
              {SEASONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Format</label>
            <Select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
            >
              {FORMATS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Eligibility</label>
            <Select
              value={eligibility}
              onChange={(e) => {
                setEligibility(e.target.value);
                setPage(1);
              }}
            >
              {ELIGIBILITIES.map((el) => (
                <option key={el.value} value={el.value}>
                  {el.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs text-[#a19da0]">
          <span>{loading ? 'Loading 2026 anime...' : `${total.toLocaleString()} anime records matching filters`}</span>
          <div className="flex items-center gap-2">
            <span>Sort:</span>
            <Select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="w-40 py-1.5 text-xs"
            >
              <option value="popularity">Popularity</option>
              <option value="score">Score</option>
              <option value="title">Title (A–Z)</option>
              <option value="recent">Release Date</option>
            </Select>
          </div>
        </div>
      </div>

      {!loading && items.length === 0 && (
        <div className="py-16 text-center text-sm text-[#a19da0] border border-dashed border-white/10 rounded-sm">
          No anime matched your filter criteria.
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {items.map((anime) => {
          const st = anime.eligibility?.status || 'NEEDS_REVIEW';
          const tone = st === 'ELIGIBLE' ? 'green' : st === 'PROVISIONAL' ? 'gold' : st === 'DELAYED' || st === 'INELIGIBLE' ? 'red' : 'amber';
          return (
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
                    {anime.format || 'TV'} · {anime.releaseSeason || ''} {anime.releaseYear || ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Badge tone={tone}>{st.replace('_', ' ')}</Badge>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-xs text-[#a19da0]">
            Page {page} of {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

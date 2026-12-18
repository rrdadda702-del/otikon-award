'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

type TrackItem = {
  id: string;
  title: string;
  artist: string | null;
  composer: string | null;
  trackType: string;
  coverImageUrl: string | null;
  anime: { id: string; titleEnglish: string | null; titleRomaji: string; coverImageUrl: string | null } | null;
};

const TYPES = [
  ['', 'All track types'],
  ['OPENING', 'Opening Themes'],
  ['ENDING', 'Ending Themes'],
  ['OST', 'Original Soundtracks'],
  ['INSERT', 'Insert Songs'],
  ['BGM', 'Background Music'],
  ['CHARACTER_SONG', 'Character Songs'],
];

export default function MusicPage() {
  const [items, setItems] = useState<TrackItem[]>([]);
  const [q, setQ] = useState('');
  const [trackType, setTrackType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '24' });
    if (q.trim()) params.set('q', q.trim());
    if (trackType) params.set('trackType', trackType);

    fetch(`/api/v1/music?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setItems(d.items || []);
        setTotalPages(d.totalPages || 1);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, q, trackType]);

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          ANIME MUSIC DATABASE
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-3">
          Music <em className="text-[#d8b76a] italic font-medium">&amp; Soundtracks</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-2xl">
          Official metadata for 2026 opening themes, ending themes, insert songs, and original soundtracks.
        </p>
      </div>

      <div className="p-4 bg-[#111116] border border-[#28262b] rounded-sm grid sm:grid-cols-3 gap-3">
        <Input
          className="sm:col-span-2"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search song title, artist, composer, or anime..."
        />
        <Select
          value={trackType}
          onChange={(e) => {
            setTrackType(e.target.value);
            setPage(1);
          }}
        >
          {TYPES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      {loading && <p className="text-xs text-[#a19da0]">Loading music tracks...</p>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((tr) => {
          const cover = tr.coverImageUrl || tr.anime?.coverImageUrl;
          return (
            <Link key={tr.id} href={`/music/${tr.id}`}>
              <Card className="p-4 hover:border-[#d8b76a]/50 transition-colors flex items-center gap-4 h-full">
                <div className="w-16 h-20 bg-[#1a1920] rounded-sm overflow-hidden shrink-0">
                  {cover ? (
                    <img src={cover} alt={tr.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-[#d8b76a]">♪</div>
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <Badge tone="gold">{tr.trackType}</Badge>
                  <div className="text-sm font-semibold line-clamp-1">{tr.title}</div>
                  <div className="text-xs text-[#c5c0ba] line-clamp-1">
                    {tr.artist || tr.composer || 'Credited Artist'}
                  </div>
                  {tr.anime && (
                    <div className="text-[11px] text-[#8f8a8e] line-clamp-1">
                      {tr.anime.titleEnglish || tr.anime.titleRomaji}
                    </div>
                  )}
                </div>
              </Card>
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
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Input, Select } from '@/components/ui/primitives';

type CharItem = {
  id: string;
  name: string;
  nameJapanese: string | null;
  imageUrl: string | null;
  category: string;
  anime: { anime: { id: string; titleEnglish: string | null; titleRomaji: string } }[];
  voiceActors: { voiceActor: { id: string; name: string; language: string } }[];
};

const CATEGORIES = [
  ['', 'All character roles'],
  ['MAIN_PROTAGONIST', 'Main Protagonist'],
  ['DEUTERAGONIST', 'Deuteragonist'],
  ['MAIN_ANTAGONIST', 'Main Antagonist'],
  ['MAJOR_SUPPORTING', 'Major Supporting'],
  ['MINOR_SUPPORTING', 'Minor Supporting'],
  ['RECURRING', 'Recurring'],
];

export default function CharactersPage() {
  const [items, setItems] = useState<CharItem[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '24' });
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);

    fetch(`/api/v1/characters?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setItems(d.items || []);
        setTotal(d.total || 0);
        setTotalPages(d.totalPages || 1);
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [page, q, category]);

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          CHARACTER DATABASE
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-3">
          Characters <em className="text-[#d8b76a] italic font-medium">of 2026</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-2xl">
          Browse characters from 2026 anime with story-importance roles, voice actor credits, and spoiler-safe profiles.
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
          placeholder="Search character name or Japanese name..."
        />
        <Select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          {CATEGORIES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      <div className="text-xs text-[#a19da0]">
        {loading ? 'Loading characters...' : `${total.toLocaleString()} characters indexed`}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {items.map((c) => (
          <Link
            key={c.id}
            href={`/characters/${c.id}`}
            className="group bg-[#111116] border border-white/10 hover:border-[#d8b76a]/50 rounded-sm overflow-hidden flex flex-col"
          >
            <div className="aspect-[3/4] bg-[#18171e] overflow-hidden">
              {c.imageUrl ? (
                <img
                  src={c.imageUrl}
                  alt={c.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full grid place-items-center text-[#d8b76a] font-serif text-2xl">C</div>
              )}
            </div>
            <div className="p-3 space-y-1.5">
              <h3 className="text-xs font-semibold line-clamp-1">{c.name}</h3>
              <p className="text-[10px] text-[#8f8a8e] line-clamp-1">
                {c.anime[0]?.anime.titleEnglish || c.anime[0]?.anime.titleRomaji || '2026 Anime'}
              </p>
              <Badge tone="gold">{c.category.replace('_', ' ')}</Badge>
            </div>
          </Link>
        ))}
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

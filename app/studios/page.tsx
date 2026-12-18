'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';

type StudioItem = {
  id: string;
  name: string;
  isAnimationStudio: boolean;
  website: string | null;
  _count: { anime: number };
  anime: { anime: { id: string; titleEnglish: string | null; titleRomaji: string; coverImageUrl: string | null } }[];
};

export default function StudiosPage() {
  const [items, setItems] = useState<StudioItem[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '24' });
    if (q.trim()) params.set('q', q.trim());

    fetch(`/api/v1/studios?${params.toString()}`)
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
  }, [page, q]);

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          ANIMATION STUDIOS &amp; PRODUCTION HOUSES
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-3">
          Studios <em className="text-[#d8b76a] italic font-medium">of 2026</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-2xl">
          Explore animation studios and producers behind 2026&apos;s anime lineup.
        </p>
      </div>

      <div className="max-w-md">
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search studio name..."
        />
      </div>

      {loading && <p className="text-xs text-[#a19da0]">Loading studios...</p>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((st) => (
          <Link key={st.id} href={`/studios/${st.id}`}>
            <Card className="p-5 hover:border-[#d8b76a]/50 transition-colors space-y-4 h-full flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold">{st.name}</h2>
                  <p className="text-xs text-[#a19da0] mt-0.5">{st._count.anime} indexed 2026 works</p>
                </div>
                <Badge tone={st.isAnimationStudio ? 'gold' : 'default'}>
                  {st.isAnimationStudio ? 'Animation' : 'Producer'}
                </Badge>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {st.anime.slice(0, 4).map((rel) => (
                  <div key={rel.anime.id} className="aspect-[3/4] bg-[#1a1920] rounded-sm overflow-hidden">
                    {rel.anime.coverImageUrl && (
                      <img src={rel.anime.coverImageUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                    )}
                  </div>
                ))}
              </div>
            </Card>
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

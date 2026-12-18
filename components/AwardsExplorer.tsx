'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Badge, Card, Input } from '@/components/ui/primitives';
import { NomineeArtwork, NomineeMetaDetails, type NomineeMetadata } from '@/components/NomineeMedia';

export type ExplorerNomination = {
  id: string;
  nomineeLabel: string;
  nomineeSubtitle: string | null;
  imageUrl: string | null;
  description: string | null;
  sourceName: string | null;
  verificationStatus: string;
  metadata: NomineeMetadata | null;
};

export type ExplorerCategory = {
  id: string;
  slug: string;
  name: string;
  groupName: string;
  nomineeType: string;
  description: string | null;
  nominations: ExplorerNomination[];
};

const INITIAL_VISIBLE = 16;

function CategoryNomineeCard({ cat }: { cat: ExplorerCategory }) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cat.nominations;
    return cat.nominations.filter(
      (n) =>
        n.nomineeLabel.toLowerCase().includes(q) ||
        (n.nomineeSubtitle || '').toLowerCase().includes(q)
    );
  }, [cat.nominations, search]);

  const visible = expanded || search.trim() ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const hasMore = filtered.length > visible.length;

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-semibold">{cat.name}</h3>
            <Badge>{cat.nomineeType}</Badge>
          </div>
          {cat.description && <p className="text-xs text-[#a19da0] mt-1">{cat.description}</p>}
        </div>
        <span className="text-xs text-[#d8b76a] shrink-0 font-semibold">
          {cat.nominations.length} nominees
        </span>
      </div>

      {cat.nominations.length > INITIAL_VISIBLE && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8f8a8e] absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${cat.nominations.length} nominees in ${cat.name}...`}
            className="pl-8 py-1.5 text-xs"
          />
        </div>
      )}

      {cat.nominations.length === 0 ? (
        <p className="text-xs text-[#8f8a8e] py-4 border-t border-white/10">
          Nominees will appear after administrator verification.
        </p>
      ) : visible.length === 0 ? (
        <p className="text-xs text-[#8f8a8e] py-4 border-t border-white/10">
          No nominees match &ldquo;{search}&rdquo;.
        </p>
      ) : (
        <div className="max-h-[560px] overflow-y-auto pr-1 pt-2 border-t border-white/10">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {visible.map((nom) => (
              <div
                key={nom.id}
                className="bg-[#0b0b10] border border-white/10 rounded-sm overflow-hidden flex flex-col"
              >
                <NomineeArtwork
                  label={nom.nomineeLabel}
                  imageUrl={nom.imageUrl}
                  metadata={nom.metadata}
                />
                <div className="p-2 space-y-1">
                  <div className="text-[11px] font-medium line-clamp-2 leading-snug text-[#f4f0e8]">
                    {nom.nomineeLabel}
                  </div>
                  <NomineeMetaDetails
                    subtitle={nom.nomineeSubtitle}
                    description={nom.description}
                    sourceName={nom.sourceName}
                    metadata={nom.metadata}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2 flex flex-wrap justify-between items-center gap-3 text-xs">
        <div className="flex items-center gap-3">
          <Link href={`/vote?category=${cat.slug}`} className="text-[#d8b76a] hover:underline">
            Vote in {cat.name} →
          </Link>
          <Link href={`/suggestions?categoryId=${cat.id}`} className="text-[#a19da0] hover:text-white">
            Suggest nominee
          </Link>
        </div>
        {hasMore && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-xs text-[#d8b76a] border border-[#d8b76a]/40 px-2.5 py-1 rounded-sm hover:bg-[#d8b76a]/10 cursor-pointer"
          >
            Show all {filtered.length} nominees
          </button>
        )}
        {expanded && !search.trim() && filtered.length > INITIAL_VISIBLE && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="text-xs text-[#a19da0] hover:text-white cursor-pointer"
          >
            Collapse
          </button>
        )}
      </div>
    </Card>
  );
}

export default function AwardsExplorer({
  groups,
}: {
  groups: { groupKey: string; groupLabel: string; categories: ExplorerCategory[] }[];
}) {
  const [globalQuery, setGlobalQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        categories: g.categories.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.nominations.some((n) => n.nomineeLabel.toLowerCase().includes(q))
        ),
      }))
      .filter((g) => g.categories.length > 0);
  }, [groups, globalQuery]);

  return (
    <div className="space-y-10">
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#8f8a8e] absolute left-3 top-3" />
        <Input
          value={globalQuery}
          onChange={(e) => setGlobalQuery(e.target.value)}
          placeholder="Search any category or nominee (e.g. Frieren, Johnny Joestar)..."
          className="pl-9 py-2.5 text-xs"
        />
      </div>

      {filteredGroups.map((group) => (
        <div key={group.groupKey} className="space-y-5">
          <div className="border-b border-[#28262b] pb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4f0e8]">
              {group.groupLabel}
            </h2>
            <Badge tone="gold">{group.categories.length} categories</Badge>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {group.categories.map((cat) => (
              <CategoryNomineeCard key={cat.id} cat={cat} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

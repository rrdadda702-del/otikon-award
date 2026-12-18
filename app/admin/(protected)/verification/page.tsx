'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui/primitives';

export default function AdminVerificationPage() {
  const [data, setData] = useState<any>(null);

  async function load() {
    const res = await fetch('/api/v1/admin/entities?type=conflicts');
    setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function resolveConflict(id: string) {
    await fetch('/api/v1/admin/entities', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'conflict', id, resolution: 'Verified AniList canonical mapping' }),
    });
    load();
  }

  async function verifyNomination(id: string) {
    await fetch('/api/v1/admin/entities', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'nomination_verify', id }),
    });
    load();
  }

  if (!data) return <Card className="p-6 text-xs text-[#a19da0]">Loading data verification queue...</Card>;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">Data Verification &amp; Conflict Resolution</h1>

      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">
            Curated [verify] Nominees Flagged for Review ({data.needsReviewNominations?.length || 0})
          </h2>
          <Badge tone="amber">Admin-Only Queue · Hidden from Public Voters</Badge>
        </div>
        {(data.needsReviewNominations?.length || 0) === 0 ? (
          <p className="text-xs text-[#8f8a8e]">All nominated entries have been verified.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {data.needsReviewNominations.map((n: any) => (
              <div
                key={n.id}
                className="p-3 bg-[#0b0b10] border border-amber-800/40 rounded-sm flex flex-wrap justify-between items-center gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#f4f0e8]">{n.nomineeLabel}</div>
                  <div className="text-[#a19da0]">
                    Category: <span className="text-[#d8b76a]">{n.category?.name}</span>
                    {n.nomineeSubtitle ? ` · ${n.nomineeSubtitle}` : ''}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => verifyNomination(n.id)}>
                  Mark Verified
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="font-display text-xl font-semibold">Source ID Conflicts ({data.conflicts.length})</h2>
        {data.conflicts.length === 0 ? (
          <p className="text-xs text-[#8f8a8e]">No unresolved source conflicts.</p>
        ) : (
          <div className="space-y-2">
            {data.conflicts.map((c: any) => (
              <div key={c.id} className="p-3 bg-[#0b0b10] border border-red-900/40 rounded-sm flex flex-wrap justify-between items-center gap-3 text-xs">
                <div>
                  <div className="font-semibold">{c.anime?.titleEnglish || c.anime?.titleRomaji || c.externalId}</div>
                  <div className="text-red-300">{c.conflictReason}</div>
                </div>
                <Button size="sm" variant="outline" onClick={() => resolveConflict(c.id)}>Mark Resolved</Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Missing Cover Images ({data.missingCover.length})</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {data.missingCover.map((a: any) => (
              <Link key={a.id} href={`/anime/${a.id}`} className="block p-2 bg-[#0b0b10] rounded-sm hover:text-[#d8b76a]">
                {a.titleEnglish || a.titleRomaji} (AniList #{a.aniListId})
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Missing Synopses ({data.missingSynopsis.length})</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {data.missingSynopsis.map((a: any) => (
              <Link key={a.id} href={`/anime/${a.id}`} className="block p-2 bg-[#0b0b10] rounded-sm hover:text-[#d8b76a]">
                {a.titleEnglish || a.titleRomaji} (AniList #{a.aniListId})
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

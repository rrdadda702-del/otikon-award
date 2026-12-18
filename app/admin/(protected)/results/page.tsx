'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { formatISTDate } from '@/lib/utils';

export default function AdminResultsPage() {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const res = await fetch('/api/v1/admin/results/calculate');
    const d = await res.json();
    setData(d);
  }

  useEffect(() => {
    load();
  }, []);

  async function calculate() {
    setMsg('');
    setErr('');
    const res = await fetch('/api/v1/admin/results/calculate', { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      setMsg(`Calculated standings across ${d.summary.length} categories.`);
      load();
    } else setErr(d.error || 'Calculation failed.');
  }

  async function publish() {
    setMsg('');
    setErr('');
    const res = await fetch('/api/v1/admin/results/publish', { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      setMsg(`Official results published at ${formatISTDate(d.publishedAt)}.`);
      load();
    } else setErr(d.error || 'Publish failed.');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Results Calculation &amp; Publication</h1>
          <p className="text-xs text-[#a19da0] mt-1">
            Winners are computed strictly from valid public votes. Ties produce shared winners. Publication requires voting to be closed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={calculate}>Calculate Snapshot</Button>
          <Button size="sm" onClick={publish}>Publish Official Winners</Button>
          <a
            href="/api/v1/admin/analytics/export?report=results"
            className="px-3 py-2 border border-[#d8b76a]/50 text-[#d8b76a] text-xs rounded-sm"
          >
            Export Results CSV
          </a>
        </div>
      </div>

      {msg && <p className="text-xs text-emerald-400">{msg}</p>}
      {err && <p className="text-xs text-red-400">{err}</p>}

      {data?.edition && (
        <Card className="p-4 flex items-center justify-between text-xs">
          <span>
            Status:{' '}
            <Badge tone={data.edition.resultsPublishedAt ? 'green' : 'amber'}>
              {data.edition.resultsPublishedAt ? `Published (${formatISTDate(data.edition.resultsPublishedAt)})` : 'UNPUBLISHED (Hidden)'}
            </Badge>
          </span>
          <span>Snapshot rows: {data.snapshots?.length || 0}</span>
        </Card>
      )}

      <div className="space-y-2.5">
        {(data?.snapshots || []).filter((s: any) => s.isWinner || s.rank <= 3).map((s: any) => (
          <Card key={s.id} className="p-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <Badge tone={s.isWinner ? 'gold' : 'default'}>#{s.rank} {s.isTie ? 'TIE' : ''}</Badge>
              <div>
                <div className="font-semibold">{s.nomineeLabel}</div>
                <div className="text-[10px] text-[#8f8a8e]">{s.category.name}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-[#d8b76a]">{s.voteCount} votes</div>
              <div className="text-[10px] text-[#8f8a8e]">{s.percentage.toFixed(2)}%</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

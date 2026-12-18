'use client';

import { useEffect, useState } from 'react';
import { Button, Card, Input, Select } from '@/components/ui/primitives';

function BarSeries({ title, items, valueKey }: { title: string; items: { label: string; value: number }[]; valueKey: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <Card className="p-5 space-y-4">
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-[#8f8a8e]">No data recorded in this date window yet.</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {items.map((item) => (
            <div key={`${valueKey}-${item.label}`} className="space-y-1 text-xs">
              <div className="flex justify-between gap-2">
                <span className="truncate text-[#d4cfc8]">{item.label}</span>
                <span className="text-[#d8b76a] font-semibold shrink-0">{item.value.toLocaleString()}</span>
              </div>
              <div className="h-2 bg-white/5 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#d8b76a]"
                  style={{ width: `${Math.max(4, Math.round((item.value / max) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState('30d');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [visitors, setVisitors] = useState<any>(null);
  const [registrations, setRegistrations] = useState<any>(null);
  const [votes, setVotes] = useState<any>(null);
  const [pages, setPages] = useState<any>(null);

  useEffect(() => {
    const q = new URLSearchParams({ range });
    if (range === 'custom' && start) q.set('start', start);
    if (range === 'custom' && end) q.set('end', end);
    const qs = q.toString();

    Promise.all([
      fetch(`/api/v1/admin/analytics/overview?${qs}`).then((r) => r.json()),
      fetch(`/api/v1/admin/analytics/visitors?${qs}`).then((r) => r.json()),
      fetch(`/api/v1/admin/analytics/registrations?${qs}`).then((r) => r.json()),
      fetch(`/api/v1/admin/analytics/votes?${qs}`).then((r) => r.json()),
      fetch(`/api/v1/admin/analytics/pages?${qs}`).then((r) => r.json()),
    ]).then(([ov, vis, reg, vo, pg]) => {
      setOverview(ov.overview);
      setVisitors(vis);
      setRegistrations(reg);
      setVotes(vo);
      setPages(pg);
    });
  }, [range, start, end]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Visitor, Registration &amp; Voting Analytics</h1>
          <p className="text-xs text-[#a19da0] mt-1">
            Privacy-preserving analytics (no IP addresses stored or exposed).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-40 text-xs">
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom range</option>
          </Select>
          {range === 'custom' && (
            <>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-36 text-xs" />
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-36 text-xs" />
            </>
          )}
          <a
            href={`/api/v1/admin/analytics/export?report=visitors&range=${range}`}
            className="px-3 py-2 border border-[#d8b76a]/50 text-[#d8b76a] text-xs rounded-sm"
          >
            Export Visitors CSV
          </a>
          <a
            href={`/api/v1/admin/analytics/export?report=votes`}
            className="px-3 py-2 border border-[#d8b76a]/50 text-[#d8b76a] text-xs rounded-sm"
          >
            Export Votes CSV
          </a>
        </div>
      </div>

      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Page Views</div><div className="text-2xl font-bold text-[#d8b76a] mt-1">{overview.pageViews}</div></Card>
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Unique Visitors</div><div className="text-2xl font-bold text-[#d8b76a] mt-1">{overview.uniqueVisitors}</div></Card>
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Sessions</div><div className="text-2xl font-bold text-[#d8b76a] mt-1">{overview.sessions}</div></Card>
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Active Visitors</div><div className="text-2xl font-bold text-emerald-400 mt-1">{overview.currentlyActiveVisitors}</div></Card>
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Registrations</div><div className="text-2xl font-bold text-[#f4f0e8] mt-1">{overview.registrations}</div></Card>
          <Card className="p-4"><div className="text-[10px] text-[#8f8a8e] uppercase">Votes Cast</div><div className="text-2xl font-bold text-[#f4f0e8] mt-1">{overview.votes}</div></Card>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <BarSeries
          title="Daily Page Views"
          valueKey="dv"
          items={(visitors?.daily || []).map((d: any) => ({ label: d.date, value: d.pageViews }))}
        />
        <BarSeries
          title="Daily Registrations"
          valueKey="dr"
          items={(registrations?.daily || []).map((d: any) => ({ label: d.date, value: d.registrations }))}
        />
        <BarSeries
          title="Daily Votes Cast"
          valueKey="dvo"
          items={(votes?.daily || []).map((d: any) => ({ label: d.date, value: d.votes }))}
        />
        <BarSeries
          title="Top Categories by Votes"
          valueKey="catv"
          items={(votes?.byCategory || []).slice(0, 12).map((c: any) => ({ label: c.name, value: c.votes }))}
        />
        <BarSeries
          title="Most Visited Pages"
          valueKey="pg"
          items={(pages?.topPages || []).map((p: any) => ({ label: p.path, value: p.views }))}
        />
        <BarSeries
          title="Device & Browser Breakdown"
          valueKey="dev"
          items={[
            ...(visitors?.devices || []).map((d: any) => ({ label: `Device: ${d.device}`, value: d.count })),
            ...(visitors?.browsers || []).map((b: any) => ({ label: `Browser: ${b.browser}`, value: b.count })),
          ]}
        />
      </div>
    </div>
  );
}

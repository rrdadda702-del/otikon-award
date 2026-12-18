'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Select } from '@/components/ui/primitives';

export default function AdminSuggestionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [msg, setMsg] = useState('');

  async function load() {
    const p = statusFilter ? `?status=${statusFilter}` : '';
    const res = await fetch(`/api/v1/admin/suggestions${p}`);
    const d = await res.json();
    setItems(d.suggestions || []);
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  async function approve(id: string) {
    const res = await fetch(`/api/v1/admin/suggestions/${id}/approve`, { method: 'POST' });
    if (res.ok) {
      setMsg('Suggestion approved and added to official nominations.');
      load();
    }
  }

  async function reject(id: string) {
    const reason = prompt('Optional rejection note for the user:') || '';
    const res = await fetch(`/api/v1/admin/suggestions/${id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      setMsg('Suggestion rejected.');
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Community Nomination Suggestions</h1>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All Suggestions</option>
        </Select>
      </div>
      {msg && <p className="text-xs text-emerald-400">{msg}</p>}

      {items.length === 0 ? (
        <Card className="p-6 text-xs text-[#a19da0]">No suggestions match this filter.</Card>
      ) : (
        <div className="space-y-3">
          {items.map((s) => (
            <Card key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{s.nomineeLabel}</span>
                  <Badge tone="gold">{s.category.name}</Badge>
                  <Badge tone={s.status === 'APPROVED' ? 'green' : s.status === 'REJECTED' ? 'red' : 'amber'}>
                    {s.status}
                  </Badge>
                </div>
                <div className="text-xs text-[#8f8a8e]">Suggested by @{s.user.username}</div>
                {s.explanation && <p className="text-xs text-[#c5c0ba] pt-1">{s.explanation}</p>}
              </div>
              {s.status === 'PENDING' && (
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" onClick={() => approve(s.id)}>Approve → Ballot</Button>
                  <Button size="sm" variant="danger" onClick={() => reject(s.id)}>Reject</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

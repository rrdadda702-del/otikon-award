'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';

export default function AdminCharactersPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');

  async function load() {
    const res = await fetch(`/api/v1/admin/entities?type=characters&q=${encodeURIComponent(q)}`);
    const d = await res.json();
    setItems(d.items || []);
  }

  useEffect(() => {
    load();
  }, [q]);

  async function verify(id: string) {
    await fetch('/api/v1/admin/entities', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'character', id, verificationStatus: 'VERIFIED' }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Character Database Management</h1>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search characters..." className="w-64" />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((c) => (
          <Card key={c.id} className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {c.imageUrl && <img src={c.imageUrl} alt="" className="w-11 h-14 object-cover rounded-sm shrink-0" />}
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{c.name}</div>
                <div className="text-[10px] text-[#8f8a8e] truncate">{c.category}</div>
                <Badge tone={c.verificationStatus === 'VERIFIED' ? 'green' : 'default'}>{c.verificationStatus}</Badge>
              </div>
            </div>
            {c.verificationStatus !== 'VERIFIED' && (
              <Button size="sm" variant="outline" onClick={() => verify(c.id)}>Verify</Button>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

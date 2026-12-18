'use client';

import { useEffect, useState } from 'react';
import { Badge, Card, Input } from '@/components/ui/primitives';

export default function AdminVoiceActorsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    fetch(`/api/v1/admin/entities?type=voice_actors&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));
  }, [q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Voice Actors Directory</h1>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search voice actors..." className="w-64" />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((v) => (
          <Card key={v.id} className="p-3.5 flex items-center gap-3">
            {v.imageUrl && <img src={v.imageUrl} alt="" className="w-11 h-14 object-cover rounded-sm shrink-0" />}
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{v.name}</div>
              <div className="flex gap-1.5 mt-1">
                <Badge tone="gold">{v.language}</Badge>
                <Badge>{v._count?.credits || 0} roles</Badge>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

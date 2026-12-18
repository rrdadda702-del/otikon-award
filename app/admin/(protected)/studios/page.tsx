'use client';

import { useEffect, useState } from 'react';
import { Badge, Card, Input } from '@/components/ui/primitives';

export default function AdminStudiosPage() {
  const [data, setData] = useState<{ studios: any[]; staff: any[] }>({ studios: [], staff: [] });
  const [q, setQ] = useState('');

  useEffect(() => {
    fetch(`/api/v1/admin/entities?type=studios&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setData({ studios: d.studios || [], staff: d.staff || [] }));
  }, [q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Studios &amp; Production Staff</h1>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search studio or staff..." className="w-64" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Animation Studios ({data.studios.length})</h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {data.studios.map((s) => (
              <div key={s.id} className="p-2.5 bg-[#0b0b10] border border-white/10 rounded-sm flex justify-between text-xs">
                <span>{s.name}</span>
                <Badge tone="gold">{s._count?.anime || 0} works</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Production Staff ({data.staff.length})</h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {data.staff.map((st) => (
              <div key={st.id} className="p-2.5 bg-[#0b0b10] border border-white/10 rounded-sm flex justify-between text-xs">
                <div>
                  <div className="font-semibold">{st.name}</div>
                  <div className="text-[10px] text-[#8f8a8e]">{st.primaryRole}</div>
                </div>
                <Badge>{st._count?.credits || 0} credits</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

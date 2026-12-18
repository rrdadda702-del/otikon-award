'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card } from '@/components/ui/primitives';

export default function AdminSettingsPage() {
  const [categories, setCategories] = useState<any[]>([]);

  async function load() {
    const res = await fetch('/api/v1/admin/entities?type=categories');
    const d = await res.json();
    setCategories(d.categories || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleActive(id: string, active: boolean) {
    await fetch('/api/v1/admin/entities', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'category', id, active: !active }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Award Categories &amp; Website Settings</h1>
        <p className="text-xs text-[#a19da0] mt-1">
          Activate or deactivate any of the 56 configured 2026 award categories.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {categories.map((c) => (
          <Card key={c.id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">{c.name}</div>
              <div className="flex gap-1.5 mt-1">
                <Badge tone="gold">{c.nomineeType}</Badge>
                <Badge>{c._count?.nominations || 0} nominees</Badge>
                <Badge tone={c.active ? 'green' : 'red'}>{c.active ? 'Active' : 'Inactive'}</Badge>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => toggleActive(c.id, c.active)}>
              {c.active ? 'Deactivate' : 'Activate'}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

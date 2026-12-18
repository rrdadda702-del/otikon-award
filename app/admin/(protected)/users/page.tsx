'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const res = await fetch(`/api/v1/admin/users?q=${encodeURIComponent(q)}`);
    const d = await res.json();
    setUsers(d.users || []);
  }

  useEffect(() => {
    load();
  }, [q]);

  async function act(userId: string, action: string) {
    setMsg('');
    const res = await fetch('/api/v1/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(`Updated user status (${action}).`);
      load();
    } else {
      setMsg(d.error || 'Action failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">User Management</h1>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search username or email..." className="w-64" />
      </div>
      {msg && <p className="text-xs text-[#d8b76a]">{msg}</p>}

      <div className="space-y-2.5">
        {users.map((u) => (
          <Card key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{u.username}</span>
                <Badge tone="gold">{u.role}</Badge>
                {u.emailVerifiedAt ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Unverified</Badge>}
                {u.suspendedAt && <Badge tone="red">Suspended</Badge>}
              </div>
              <div className="text-xs text-[#8f8a8e]">
                {u.email} · {u._count.votes} votes · {u._count.suggestions} suggestions
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!u.emailVerifiedAt && (
                <Button size="sm" variant="outline" onClick={() => act(u.id, 'VERIFY_EMAIL')}>
                  Verify Email
                </Button>
              )}
              {u.suspendedAt ? (
                <Button size="sm" variant="outline" onClick={() => act(u.id, 'UNSUSPEND')}>
                  Unsuspend
                </Button>
              ) : (
                <Button size="sm" variant="danger" onClick={() => act(u.id, 'SUSPEND')}>
                  Suspend
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

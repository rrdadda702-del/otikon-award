'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card } from '@/components/ui/primitives';

export default function AdminAuditLogsPage() {
  const [data, setData] = useState<any>(null);
  const [backupMsg, setBackupMsg] = useState('');

  useEffect(() => {
    fetch('/api/v1/admin/audit-logs')
      .then((r) => r.json())
      .then(setData);
  }, []);

  async function runBackup() {
    setBackupMsg('Exporting backup...');
    const res = await fetch('/api/v1/admin/backup', { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      setBackupMsg(`Backup stored at ${d.key} (${d.driver} driver) — ${d.counts.votes} votes, ${d.counts.animeCount} anime.`);
    } else {
      setBackupMsg(d.error || 'Backup failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Audit Logs &amp; Database Backup</h1>
        <Button size="sm" onClick={runBackup}>Export JSON Snapshot Backup</Button>
      </div>
      {backupMsg && <p className="text-xs text-emerald-400">{backupMsg}</p>}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Administrator Audit Log</h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {(data?.adminLogs || []).map((l: any) => (
              <div key={l.id} className="p-2.5 bg-[#0b0b10] border border-white/10 rounded-sm text-xs">
                <div className="flex justify-between">
                  <Badge tone="gold">{l.action}</Badge>
                  <span className="text-[10px] text-[#8f8a8e]">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
                <div className="text-[11px] text-[#c5c0ba] mt-1">
                  {l.entityType} {l.entityId || ''}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold">Vote Change Audit Trail</h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {(data?.voteLogs || []).map((v: any) => (
              <div key={v.id} className="p-2.5 bg-[#0b0b10] border border-white/10 rounded-sm text-xs">
                <div className="flex justify-between">
                  <Badge tone={v.action === 'CAST' ? 'green' : 'amber'}>{v.action}</Badge>
                  <span className="text-[10px] text-[#8f8a8e]">{new Date(v.changedAt).toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-[#8f8a8e] mt-1">Vote {v.voteId.slice(0, 8)}… · Category {v.categoryId.slice(0, 8)}…</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

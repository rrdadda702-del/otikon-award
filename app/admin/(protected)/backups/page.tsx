'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface BackupRecord {
  id: string;
  filename: string;
  backupType: string;
  format: string;
  status: string;
  sizeBytes: number;
  checksumSha256: string | null;
  tableCounts: Record<string, number | boolean> | null;
  errorMessage: string | null;
  verifiedAt: string | null;
  restoredAt: string | null;
  createdAt: string;
  creator: { username: string; role: string } | null;
}

interface ScheduleConfig {
  enabled: boolean;
  intervalHours: number;
  retentionCount: number;
  includePgDump: boolean;
  lastRunAt?: string;
}

export default function AdminBackupsPage() {
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [schedule, setSchedule] = useState<ScheduleConfig>({
    enabled: false,
    intervalHours: 24,
    retentionCount: 14,
    includePgDump: true,
  });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [canRestore, setCanRestore] = useState(false);
  const [canSchedule, setCanSchedule] = useState(false);

  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [restoring, setRestoring] = useState(false);

  const loadBackups = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bkRes, sessRes] = await Promise.all([
        fetch('/api/admin/backups'),
        fetch('/api/admin/auth/session'),
      ]);
      const json = await bkRes.json();
      if (!bkRes.ok) throw new Error(json.error || 'Failed to load backups');
      const sess = sessRes.ok ? await sessRes.json() : null;
      setCanRestore(Boolean(sess?.permissions?.canRestoreBackups));
      setCanSchedule(Boolean(sess?.permissions?.canScheduleBackups));
      setBackups(json.backups || []);
      if (json.schedule) setSchedule(json.schedule);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch backups');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  async function handleCreateBackup() {
    setCreating(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includePgDump: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Backup creation failed');
      setNotice(`Verified backup created: ${json.backup.filename}`);
      loadBackups();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Backup failed');
    } finally {
      setCreating(false);
    }
  }

  async function handleVerify(id: string) {
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/backups/${id}/verify`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Integrity verification failed');
      setNotice(`Integrity verified (SHA-256 matched) for ${json.backup.filename}.`);
      loadBackups();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed');
    }
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_SCHEDULE', schedule }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update backup schedule');
      setNotice('Scheduled backup policy saved.');
      setSchedule(json.schedule);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save schedule');
    }
  }

  async function handleRestore(e: React.FormEvent) {
    e.preventDefault();
    if (!restoreTarget) return;
    setRestoring(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/backups/${restoreTarget.id}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmationText: confirmText,
          password: confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Restoration failed');
      setRestoreTarget(null);
      setConfirmText('');
      setConfirmPassword('');
      setNotice(
        `Database restored from ${json.backup.filename}. Pre-restore safety snapshot: ${json.preRestoreBackup.filename}.`
      );
      loadBackups();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Restoration failed');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">DISASTER RECOVERY · SHA-256 VERIFIED</div>
          <h1>
            Database <em>Backups</em>
          </h1>
          <p>
            Create SHA-256 verified snapshots in private server storage outside the web root, verify
            backup integrity, and configure scheduled automated runs.
          </p>
        </div>
        <div className="admin-actions-row">
          <button type="button" className="admin-btn admin-btn-outline" onClick={loadBackups}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            disabled={creating}
            className="admin-btn admin-btn-gold"
            onClick={handleCreateBackup}
          >
            <DatabaseBackup size={14} /> {creating ? 'Creating Snapshot…' : 'Create Manual Backup'}
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-alert admin-alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn admin-btn-sm admin-btn-outline" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="admin-alert admin-alert-success">
          <span>{notice}</span>
          <button type="button" className="admin-btn admin-btn-sm admin-btn-outline" onClick={() => setNotice('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* Backup History */}
      <section className="admin-card">
        <div className="admin-card-header">
          <h2>Backup History</h2>
          <span className="status-pill status-approved">Stored Outside public/</span>
        </div>

        {loading ? (
          <p className="muted">Loading backup records…</p>
        ) : backups.length === 0 ? (
          <p className="muted">No backups have been created yet. Click &ldquo;Create Manual Backup&rdquo; above.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Snapshot File</th>
                  <th>Type</th>
                  <th>Size & SHA-256</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.filename}</div>
                      {b.tableCounts && (
                        <div className="muted" style={{ fontSize: 11 }}>
                          Anime: {String(b.tableCounts.anime ?? 0)} · Votes:{' '}
                          {String(b.tableCounts.votes ?? 0)} · Users:{' '}
                          {String(b.tableCounts.users ?? 0)}
                        </div>
                      )}
                      {b.errorMessage && (
                        <div style={{ fontSize: 11, color: '#ffadb4' }}>{b.errorMessage}</div>
                      )}
                    </td>
                    <td>{b.backupType}</td>
                    <td style={{ fontSize: 11 }}>
                      <div>{(b.sizeBytes / 1024).toFixed(1)} KB</div>
                      <div className="muted">
                        {b.checksumSha256 ? `${b.checksumSha256.slice(0, 16)}…` : '—'}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          b.status === 'VERIFIED' || b.status === 'RESTORED'
                            ? 'status-approved'
                            : b.status === 'FAILED'
                              ? 'status-rejected'
                              : 'status-review'
                        }`}
                      >
                        {b.status === 'VERIFIED' && <CheckCircle2 size={11} />}
                        {b.status}
                      </span>
                    </td>
                    <td className="muted">
                      <div>{new Date(b.createdAt).toLocaleString()}</div>
                      <div>{b.creator?.username || 'Scheduled'}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => handleVerify(b.id)}
                        >
                          <ShieldCheck size={13} /> Verify
                        </button>
                        {canRestore && (b.status === 'VERIFIED' || b.status === 'RESTORED') && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger admin-btn-sm"
                            onClick={() => {
                              setRestoreTarget(b);
                              setConfirmText('');
                              setConfirmPassword('');
                            }}
                          >
                            <RotateCcw size={13} /> Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Scheduled Backup Config & Instructions */}
      <div className="admin-grid-2">
        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Scheduled Backup Policy</h2>
            {!canSchedule && <span className="status-pill">Super Admin Only</span>}
          </div>
          <form onSubmit={handleSaveSchedule} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <input
                type="checkbox"
                disabled={!canSchedule}
                checked={schedule.enabled}
                onChange={(e) => setSchedule({ ...schedule, enabled: e.target.checked })}
              />
              Enable scheduled automated backups
            </label>
            <div className="admin-grid-2">
              <div className="admin-field">
                <label>Interval (Hours)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  disabled={!canSchedule}
                  className="admin-input"
                  value={schedule.intervalHours}
                  onChange={(e) =>
                    setSchedule({ ...schedule, intervalHours: Number(e.target.value) || 24 })
                  }
                />
              </div>
              <div className="admin-field">
                <label>Scheduled Retention Count</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!canSchedule}
                  className="admin-input"
                  value={schedule.retentionCount}
                  onChange={(e) =>
                    setSchedule({ ...schedule, retentionCount: Number(e.target.value) || 14 })
                  }
                />
              </div>
            </div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <input
                type="checkbox"
                disabled={!canSchedule}
                checked={schedule.includePgDump}
                onChange={(e) => setSchedule({ ...schedule, includePgDump: e.target.checked })}
              />
              Also generate pg_dump SQL sidecar when PostgreSQL CLI tools are installed
            </label>
            {schedule.lastRunAt && (
              <div className="muted" style={{ fontSize: 12 }}>
                Last scheduled run: {new Date(schedule.lastRunAt).toLocaleString()}
              </div>
            )}
            {canSchedule && (
              <button type="submit" className="admin-btn admin-btn-gold" style={{ width: 'fit-content' }}>
                Save Schedule Settings
              </button>
            )}
          </form>
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Configuring Automated Backups</h2>
          </div>
          <div style={{ fontSize: 12, color: '#cbc6be', lineHeight: 1.7 }}>
            <p style={{ marginTop: 0 }}>
              1. <strong>Windows Task Scheduler / Linux Cron:</strong> Schedule the built-in CLI
              backup runner every day or hour:
            </p>
            <pre
              style={{
                background: '#09090d',
                border: '1px solid #28262b',
                padding: 10,
                borderRadius: 6,
                color: '#d8b76a',
                overflowX: 'auto',
              }}
            >
              npm run backup:run
            </pre>
            <p>
              2. <strong>Authenticated Webhook Trigger:</strong> Set{' '}
              <code>BACKUP_CRON_SECRET</code> in <code>.env</code> (at least 16 chars) and send a
              <code>POST /api/admin/backups/scheduled</code> request with{' '}
              <code>Authorization: Bearer &lt;BACKUP_CRON_SECRET&gt;</code>.
            </p>
            <p style={{ marginBottom: 0 }}>
              3. <strong>Private Storage:</strong> Set <code>BACKUP_DIR</code> in <code>.env</code>{' '}
              to an off-webroot encrypted volume in production (defaults to{' '}
              <code>./storage/backups</code>).
            </p>
          </div>
        </section>
      </div>

      {/* Restore Workflow Modal */}
      {restoreTarget && (
        <div className="admin-modal-backdrop" onClick={() => setRestoreTarget(null)}>
          <div className="admin-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2 style={{ color: '#ffadb4' }}>
                <ShieldAlert size={18} /> Confirm Verified Restore
              </h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setRestoreTarget(null)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 13, color: '#cbc6be', lineHeight: 1.6 }}>
              Restoring <strong>{restoreTarget.filename}</strong> will re-verify its SHA-256
              checksum, automatically create a <strong>PRE_RESTORE safety backup</strong> of your
              current database, and replace current application tables inside an atomic transaction.
            </p>
            <form onSubmit={handleRestore} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-field">
                <label>
                  Type <strong>RESTORE {restoreTarget.id.slice(0, 8).toUpperCase()}</strong> to
                  confirm
                </label>
                <input
                  className="admin-input"
                  required
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={`RESTORE ${restoreTarget.id.slice(0, 8).toUpperCase()}`}
                />
              </div>
              <div className="admin-field">
                <label>Re-enter your Super Admin Password</label>
                <input
                  type="password"
                  className="admin-input"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setRestoreTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" disabled={restoring} className="admin-btn admin-btn-danger">
                  {restoring ? 'Verifying & Restoring…' : 'Execute Verified Restore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

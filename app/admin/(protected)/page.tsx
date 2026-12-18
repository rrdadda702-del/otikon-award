'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  CheckCircle2,
  Database,
  DownloadCloud,
  Film,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Vote,
} from 'lucide-react';

interface DashboardData {
  stats: {
    totalAnime: number;
    approvedAnime: number;
    awaitingReview: number;
    rejectedAnime: number;
    provisionalAnime: number;
    delayedAnime: number;
    totalUsers: number;
    totalNominations: number;
    totalVotes: number;
    totalCategories: number;
    activeCategories: number;
    pendingSuggestions: number;
  };
  charts: {
    eligibility: { label: string; value: number; key: string }[];
    formats: { label: string; value: number }[];
    seasons: { label: string; value: number }[];
    categories: { id: string; name: string; groupName: string; nominations: number; votes: number }[];
  };
  recentActivity: {
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata: { summary?: string } | null;
    createdAt: string;
    admin: { username: string; role: string } | null;
  }[];
  health: {
    databaseConnected: boolean;
    databaseLatencyMs: number;
    aniListConfigured: boolean;
    authSecretConfigured: boolean;
    latestImportJob: {
      id: string;
      status: string;
      mode: string;
      createdCount: number;
      updatedCount: number;
      conflictCount: number;
      errorCount: number;
      createdAt: string;
    } | null;
    latestBackup: {
      id: string;
      filename: string;
      status: string;
      sizeBytes: number;
      createdAt: string;
    } | null;
  };
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch dashboard statistics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="admin-card">
        <p className="muted">Loading live PostgreSQL statistics…</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="admin-alert admin-alert-error">
        <span>{error}</span>
        <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={loadDashboard}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { stats, charts, recentActivity, health } = data;
  const maxFormat = Math.max(1, ...charts.formats.map((f) => f.value));
  const maxEligibility = Math.max(1, ...charts.eligibility.map((e) => e.value));

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">OTIKON AWARD · LIVE POSTGRESQL TELEMETRY</div>
          <h1>
            Operations <em>Dashboard</em>
          </h1>
          <p>Real-time anime catalogue, eligibility, award nominations, voting, and system health.</p>
        </div>
        <div className="admin-actions-row">
          <button
            type="button"
            className="admin-btn admin-btn-outline"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={14} />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link href="/admin/import" className="admin-btn admin-btn-outline">
            <DownloadCloud size={14} /> Run AniList Import
          </Link>
          <Link href="/admin/anime" className="admin-btn admin-btn-gold">
            <Plus size={14} /> Manage Anime
          </Link>
        </div>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <span>Total Anime</span>
          <strong>{stats.totalAnime.toLocaleString()}</strong>
          <small>PostgreSQL catalogue records</small>
        </div>
        <div className="admin-stat-card">
          <span>Approved Anime</span>
          <strong>{stats.approvedAnime.toLocaleString()}</strong>
          <small>Eligible for 2026 awards</small>
        </div>
        <div className="admin-stat-card">
          <span>Awaiting Review</span>
          <strong>{stats.awaitingReview.toLocaleString()}</strong>
          <small>Needs eligibility decision</small>
        </div>
        <div className="admin-stat-card">
          <span>Rejected Anime</span>
          <strong>{stats.rejectedAnime.toLocaleString()}</strong>
          <small>Marked ineligible</small>
        </div>
        <div className="admin-stat-card">
          <span>Registered Users</span>
          <strong>{stats.totalUsers.toLocaleString()}</strong>
          <small>Active accounts</small>
        </div>
        <div className="admin-stat-card">
          <span>Total Nominations</span>
          <strong>{stats.totalNominations.toLocaleString()}</strong>
          <small>{stats.pendingSuggestions} pending suggestions</small>
        </div>
        <div className="admin-stat-card">
          <span>Total Votes</span>
          <strong>{stats.totalVotes.toLocaleString()}</strong>
          <small>Verified public ballots</small>
        </div>
        <div className="admin-stat-card">
          <span>Award Categories</span>
          <strong>{stats.activeCategories.toLocaleString()}</strong>
          <small>{stats.totalCategories} total configured</small>
        </div>
      </div>

      {/* Quick Actions & System Health */}
      <div className="admin-grid-2">
        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Quick Actions</h2>
          </div>
          <div className="admin-grid-2" style={{ gap: 10 }}>
            <Link href="/admin/eligibility?status=NEEDS_REVIEW" className="admin-btn admin-btn-outline">
              <ShieldCheck size={15} /> Review Pending ({stats.awaitingReview})
            </Link>
            <Link href="/admin/awards" className="admin-btn admin-btn-outline">
              <Award size={15} /> Manage Categories & Nominees
            </Link>
            <Link href="/admin/voting" className="admin-btn admin-btn-outline">
              <Vote size={15} /> Voting Schedule & Tallies
            </Link>
            <Link href="/admin/backups" className="admin-btn admin-btn-outline">
              <Database size={15} /> Create Database Backup
            </Link>
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <h2>System Health & Status</h2>
            <span
              className={`status-pill ${health.databaseConnected ? 'status-approved' : 'status-rejected'}`}
            >
              {health.databaseConnected ? (
                <>
                  <CheckCircle2 size={12} /> PostgreSQL Online ({health.databaseLatencyMs}ms)
                </>
              ) : (
                <>
                  <ShieldAlert size={12} /> Database Offline
                </>
              )}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">Latest Import Job</span>
              <span>
                {health.latestImportJob ? (
                  <Link href="/admin/import" style={{ color: '#d8b76a' }}>
                    {health.latestImportJob.status} · +{health.latestImportJob.createdCount} / ↻
                    {health.latestImportJob.updatedCount} (
                    {new Date(health.latestImportJob.createdAt).toLocaleDateString()})
                  </Link>
                ) : (
                  'No imports recorded yet'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">Latest Database Backup</span>
              <span>
                {health.latestBackup ? (
                  <Link href="/admin/backups" style={{ color: '#d8b76a' }}>
                    {health.latestBackup.status} ·{' '}
                    {Math.round(health.latestBackup.sizeBytes / 1024)} KB
                  </Link>
                ) : (
                  'No backups created yet'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">AniList GraphQL Endpoint</span>
              <span>{health.aniListConfigured ? 'Configured' : 'Missing'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">Session Signing Key</span>
              <span>{health.authSecretConfigured ? 'Strong Secret Active' : 'Check AUTH_SECRET'}</span>
            </div>
          </div>
        </section>
      </div>

      {/* Charts */}
      <div className="admin-grid-2">
        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Eligibility Distribution</h2>
          </div>
          <div className="admin-bar-chart">
            {charts.eligibility.map((row) => (
              <div className="admin-bar-row" key={row.key}>
                <span>{row.label}</span>
                <div className="admin-bar-track">
                  <div
                    className="admin-bar-fill"
                    style={{ width: `${Math.round((row.value / maxEligibility) * 100)}%` }}
                  />
                </div>
                <strong style={{ textAlign: 'right' }}>{row.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Anime Formats Breakdown</h2>
          </div>
          {charts.formats.length === 0 ? (
            <p className="muted">No anime records in PostgreSQL yet. Run an AniList import or add anime manually.</p>
          ) : (
            <div className="admin-bar-chart">
              {charts.formats.map((row) => (
                <div className="admin-bar-row" key={row.label}>
                  <span>{row.label}</span>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ width: `${Math.round((row.value / maxFormat) * 100)}%` }}
                    />
                  </div>
                  <strong style={{ textAlign: 'right' }}>{row.value}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Category & Activity */}
      <div className="admin-grid-2">
        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Category Nominations & Votes</h2>
            <Link href="/admin/awards" className="admin-btn admin-btn-outline admin-btn-sm">
              Open Awards
            </Link>
          </div>
          {charts.categories.length === 0 ? (
            <p className="muted">
              No award categories configured yet. Initialize the 2026 edition in Awards & Nominees.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Group</th>
                    <th>Nominees</th>
                    <th>Votes</th>
                  </tr>
                </thead>
                <tbody>
                  {charts.categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>{cat.name}</td>
                      <td className="muted">{cat.groupName}</td>
                      <td>{cat.nominations}</td>
                      <td>{cat.votes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Recent Administrative Activity</h2>
            <Link href="/admin/logs" className="admin-btn admin-btn-outline admin-btn-sm">
              <Activity size={13} /> All Logs
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="muted">No administrative audit events recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#0d0d12',
                    border: '1px solid #242228',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>
                      <span style={{ color: '#d8b76a' }}>{act.action}</span>{' '}
                      <span className="muted">· {act.entityType}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#cbc6be', marginTop: 3 }}>
                      {act.metadata?.summary || act.entityId || 'Action recorded'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 11, color: '#d8b76a' }}>
                      {act.admin?.username || 'Admin'}
                    </div>
                    <div style={{ fontSize: 10, color: '#847f86' }}>
                      {new Date(act.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';

type RecordItem = {
  id: number;
  idMal?: number | null;
  title: { english?: string | null; romaji: string; native?: string | null };
  format?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  coverImage?: { extraLarge?: string; large?: string };
  genres: string[];
};

type ScanResult = {
  scannedAt: string;
  source: string;
  scope: { year: number | null; season: string | null; format: string | null; mode: string };
  pagesScanned: number;
  sourceTotal: number;
  uniqueRecords: number;
  hasMore: boolean;
  missing: Record<string, number>;
  formatCounts: Record<string, number>;
  records: RecordItem[];
  persistence: string;
  importJobId?: string | null;
  createdCount?: number;
  updatedCount?: number;
  malIdConflictCount?: number;
  malIdConflicts?: { aniListId: number; malId: number; existingAnimeId: string; title: string }[];
  errorCount?: number;
  failures?: { aniListId: number; title: string; error: string }[];
  note: string;
};

interface ImportJobSummary {
  id: string;
  source: string;
  mode: string;
  season: string | null;
  format: string | null;
  pagesScanned: number;
  sourceTotal: number;
  importedCount: number;
  createdCount: number;
  updatedCount: number;
  conflictCount: number;
  errorCount: number;
  status: string;
  missingReport: Record<string, number> | null;
  triggeredByUsername: string | null;
  createdAt: string;
  completedAt: string | null;
}

interface JobDetailRecord {
  id: string;
  externalId: string;
  conflictFlag: boolean;
  conflictReason: string | null;
  importedAt: string;
  rawData: RecordItem;
  anime: {
    id: string;
    aniListId: number | null;
    malId: number | null;
    titleEnglish: string | null;
    titleRomaji: string;
    coverImageUrl: string | null;
    verificationStatus: string;
    eligibility: { status: string } | null;
  } | null;
}

const seasons = [
  ['', 'All seasons'],
  ['WINTER', 'Winter'],
  ['SPRING', 'Spring'],
  ['SUMMER', 'Summer'],
  ['FALL', 'Fall'],
];
const formats = [
  ['', 'All formats'],
  ['TV', 'TV'],
  ['TV_SHORT', 'TV short'],
  ['MOVIE', 'Movie'],
  ['OVA', 'OVA'],
  ['ONA', 'ONA'],
  ['SPECIAL', 'Special'],
  ['MUSIC', 'Music'],
];

export default function AdminImportCentrePage() {
  const [season, setSeason] = useState('');
  const [format, setFormat] = useState('');
  const [mode, setMode] = useState<'year' | 'continuing'>('year');
  const [year, setYear] = useState('2026');
  const [maxPages, setMaxPages] = useState('3');
  const [persist, setPersist] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [search, setSearch] = useState('');

  const [jobs, setJobs] = useState<ImportJobSummary[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobDetail, setJobDetail] = useState<{
    id: string;
    status: string;
    errorLog: string | null;
    missingReport: Record<string, number> | null;
    records: JobDetailRecord[];
  } | null>(null);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const res = await fetch('/api/admin/import-jobs');
      const json = await res.json();
      if (res.ok) setJobs(json.jobs || []);
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  async function runScan() {
    setLoading(true);
    setError('');
    setNotice('');
    setResult(null);
    setProgressMsg(`Scanning up to ${maxPages} AniList pages (${mode})…`);
    try {
      const res = await fetch('/api/admin/import-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          season,
          format,
          mode,
          year: Number(year) || 2026,
          maxPages: Number(maxPages),
          persist,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import scan failed');
      setResult(data);
      if (persist) {
        setNotice(
          `Import job completed: ${data.createdCount ?? 0} created, ${data.updatedCount ?? 0} updated, ${data.malIdConflictCount ?? 0} MAL conflicts.`
        );
        loadJobs();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to scan AniList');
    } finally {
      setLoading(false);
      setProgressMsg('');
    }
  }

  async function openJobDetail(id: string) {
    setError('');
    try {
      const res = await fetch(`/api/admin/import-jobs/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load job details');
      setJobDetail(json.job);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load job details');
    }
  }

  async function retryFailedJob(id: string) {
    setRetryingJobId(id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/import-jobs/${id}`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Retry failed');
      setNotice(
        json.message ||
          `Retried ${json.retriedCount} records: ${json.succeededCount} succeeded, ${json.remainingErrors} remaining.`
      );
      loadJobs();
      if (jobDetail?.id === id) openJobDetail(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Retry failed');
    } finally {
      setRetryingJobId(null);
    }
  }

  function exportPreviewCsv() {
    if (!result) return;
    const rows = [
      ['AniList ID', 'MAL ID', 'Title', 'Format', 'Season', 'Year', 'Episodes', 'Cover URL', 'Genres'],
      ...result.records.map((a) => [
        a.id,
        a.idMal || '',
        a.title.english || a.title.romaji,
        a.format || '',
        a.season || '',
        a.seasonYear || '',
        a.episodes || '',
        a.coverImage?.extraLarge || a.coverImage?.large || '',
        (a.genres || []).join('|'),
      ]),
    ];
    const csv = rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'otikon-anilist-import-preview.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = useMemo(
    () =>
      (result?.records || []).filter((a) =>
        `${a.title.english || ''} ${a.title.romaji} ${a.title.native || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [result, search]
  );

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">ANILIST SYNC · SOURCE PROVENANCE</div>
          <h1>
            Import <em>Centre</em>
          </h1>
          <p>
            Idempotent AniList imports with verified-field protection, MAL ID conflict flagging,
            missing-data reports, CSV exports, and safe failure retries.
          </p>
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

      {/* Import Runner */}
      <section className="admin-card">
        <div className="admin-card-header">
          <h2>Run AniList Discovery & Import</h2>
          <span className="status-pill status-info">VERIFIED DATA PROTECTED</span>
        </div>

        <div className="admin-filters-bar">
          <div className="admin-field">
            <label>Mode</label>
            <select
              className="admin-select"
              value={mode}
              onChange={(e) => {
                const m = e.target.value as 'year' | 'continuing';
                setMode(m);
                if (m === 'continuing') {
                  setSeason('');
                  setFormat('');
                }
              }}
            >
              <option value="year">Seasonal Year</option>
              <option value="continuing">Currently Releasing Queue</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Year</label>
            <input
              type="number"
              className="admin-input"
              disabled={mode === 'continuing'}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>
          <div className="admin-field">
            <label>Season</label>
            <select
              className="admin-select"
              disabled={mode === 'continuing'}
              value={season}
              onChange={(e) => setSeason(e.target.value)}
            >
              {seasons.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label>Format</label>
            <select
              className="admin-select"
              disabled={mode === 'continuing'}
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {formats.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label>Batch Size</label>
            <select
              className="admin-select"
              value={maxPages}
              onChange={(e) => setMaxPages(e.target.value)}
            >
              {['1', '3', '5', '10'].map((p) => (
                <option key={p} value={p}>
                  {p} pages (up to {Number(p) * 50})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="admin-actions-row" style={{ justifyContent: 'space-between' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={persist}
              onChange={(e) => setPersist(e.target.checked)}
            />
            Save imported records to PostgreSQL (new anime always start as NEEDS_REVIEW)
          </label>
          <button
            type="button"
            disabled={loading}
            className="admin-btn admin-btn-gold"
            onClick={runScan}
          >
            <RefreshCw size={14} />
            {loading ? progressMsg || 'Running import…' : persist ? 'Scan & Save to PostgreSQL' : 'Preview Scan Only'}
          </button>
        </div>
      </section>

      {/* Live Scan Output */}
      {result && (
        <section className="admin-card">
          <div className="admin-card-header">
            <h2>Latest Scan Report ({result.persistence})</h2>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              onClick={exportPreviewCsv}
            >
              <Download size={13} /> Export Batch CSV
            </button>
          </div>

          <div className="admin-stats-grid">
            <div className="admin-stat-card">
              <span>Unique Scanned</span>
              <strong>{result.uniqueRecords}</strong>
              <small>{result.pagesScanned} pages · {result.sourceTotal} total</small>
            </div>
            <div className="admin-stat-card">
              <span>Created</span>
              <strong>{result.createdCount ?? 0}</strong>
              <small>New anime rows</small>
            </div>
            <div className="admin-stat-card">
              <span>Updated</span>
              <strong>{result.updatedCount ?? 0}</strong>
              <small>Idempotent updates</small>
            </div>
            <div className="admin-stat-card">
              <span>MAL Conflicts</span>
              <strong>{result.malIdConflictCount ?? 0}</strong>
              <small>{result.errorCount ?? 0} failed items</small>
            </div>
          </div>

          {result.malIdConflicts && result.malIdConflicts.length > 0 && (
            <div className="admin-alert admin-alert-info" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <strong>
                <AlertTriangle size={14} /> {result.malIdConflicts.length} MAL ID Conflict(s) Preserved Safely
              </strong>
              {result.malIdConflicts.map((c) => (
                <div key={c.aniListId} style={{ fontSize: 12 }}>
                  AniList #{c.aniListId} ({c.title}) skipped conflicting MAL #{c.malId} already owned by {c.existingAnimeId}.
                </div>
              ))}
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <strong style={{ fontSize: 12, color: '#d8b76a' }}>Missing-Data Report:</strong>{' '}
            {Object.entries(result.missing).map(([k, v]) => (
              <span key={k} className="status-pill" style={{ marginRight: 6, marginTop: 6 }}>
                missing {k}: {v}
              </span>
            ))}
          </div>

          <div className="admin-field" style={{ maxWidth: 320, marginBottom: 12 }}>
            <label>Filter Scanned Records</label>
            <input
              className="admin-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles in this batch…"
            />
          </div>

          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {filtered.map((a) => (
              <div
                key={a.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '8px 0',
                  borderTop: '1px solid #ffffff10',
                }}
              >
                {a.coverImage?.large || a.coverImage?.extraLarge ? (
                  <img
                    src={a.coverImage.large || a.coverImage.extraLarge}
                    alt=""
                    className="admin-thumb"
                  />
                ) : (
                  <div className="admin-thumb-placeholder">O</div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {a.title.english || a.title.romaji}
                  </div>
                  <div className="muted" style={{ fontSize: 11 }}>
                    AniList #{a.id} {a.idMal ? `· MAL #${a.idMal}` : ''} · {a.format || '—'} ·{' '}
                    {a.season || ''} {a.seasonYear || ''}
                  </div>
                </div>
                <span className="status-pill">{a.genres?.length || 0} genres</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Import History */}
      <section className="admin-card">
        <div className="admin-card-header">
          <h2>Import Job History</h2>
          <button
            type="button"
            className="admin-btn admin-btn-outline admin-btn-sm"
            onClick={loadJobs}
          >
            Refresh History
          </button>
        </div>

        {loadingJobs ? (
          <p className="muted">Loading import history…</p>
        ) : jobs.length === 0 ? (
          <p className="muted">No persistent import jobs recorded yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Scope</th>
                  <th>Records</th>
                  <th>Conflicts / Errors</th>
                  <th>Status</th>
                  <th>Admin</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>{new Date(job.createdAt).toLocaleString()}</td>
                    <td>
                      {job.mode} {job.season || ''} {job.format || ''}
                    </td>
                    <td>
                      {job.importedCount} scanned ({job.createdCount} new / {job.updatedCount} upd)
                    </td>
                    <td>
                      {job.conflictCount} conflicts · {job.errorCount} errors
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          job.status === 'COMPLETED'
                            ? 'status-approved'
                            : job.status === 'RUNNING'
                              ? 'status-info'
                              : 'status-rejected'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td>{job.triggeredByUsername || 'System'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => openJobDetail(job.id)}
                          title="View job details"
                        >
                          <Eye size={13} /> Details
                        </button>
                        <a
                          href={`/api/admin/import-jobs/${job.id}/export`}
                          className="admin-btn admin-btn-outline admin-btn-sm"
                        >
                          <Download size={13} /> CSV
                        </a>
                        {job.errorCount > 0 && (
                          <button
                            type="button"
                            disabled={retryingJobId === job.id}
                            className="admin-btn admin-btn-gold admin-btn-sm"
                            onClick={() => retryFailedJob(job.id)}
                          >
                            <RotateCcw size={13} /> Retry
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

      {/* Job Detail Modal */}
      {jobDetail && (
        <div className="admin-modal-backdrop" onClick={() => setJobDetail(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>Import Job {jobDetail.id.slice(0, 8)}</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setJobDetail(null)}
              >
                <X size={16} />
              </button>
            </div>
            {jobDetail.missingReport && (
              <div style={{ marginBottom: 14 }}>
                <strong style={{ fontSize: 12, color: '#d8b76a' }}>Missing-Data Summary:</strong>{' '}
                {Object.entries(jobDetail.missingReport).map(([k, v]) => (
                  <span key={k} className="status-pill" style={{ marginRight: 6 }}>
                    {k}: {v}
                  </span>
                ))}
              </div>
            )}
            <div className="admin-table-wrap" style={{ maxHeight: '55vh' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>AniList</th>
                    <th>Title</th>
                    <th>DB MAL ID</th>
                    <th>Eligibility</th>
                    <th>Conflict / Error</th>
                  </tr>
                </thead>
                <tbody>
                  {jobDetail.records.map((r) => (
                    <tr key={r.id}>
                      <td>#{r.externalId}</td>
                      <td>
                        {r.anime?.titleEnglish ||
                          r.anime?.titleRomaji ||
                          r.rawData?.title?.english ||
                          r.rawData?.title?.romaji}
                      </td>
                      <td>{r.anime?.malId ?? '—'}</td>
                      <td>{r.anime?.eligibility?.status || 'NEEDS_REVIEW'}</td>
                      <td>
                        {r.conflictFlag ? (
                          <span className="status-pill status-rejected">
                            {r.conflictReason || 'Conflict'}
                          </span>
                        ) : (
                          <span className="status-pill status-approved">Clean</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

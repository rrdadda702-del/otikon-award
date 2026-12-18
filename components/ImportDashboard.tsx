'use client';

import { useMemo, useState } from 'react';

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
  note: string;
};

const seasons = [ ['','All seasons'], ['WINTER','Winter'], ['SPRING','Spring'], ['SUMMER','Summer'], ['FALL','Fall'] ];
const formats = [ ['','All formats'], ['TV','TV'], ['TV_SHORT','TV short'], ['MOVIE','Movie'], ['OVA','OVA'], ['ONA','ONA'], ['SPECIAL','Special'], ['MUSIC','Music'] ];

export default function ImportDashboard() {
  const [season, setSeason] = useState('');
  const [format, setFormat] = useState('');
  const [mode, setMode] = useState('year');
  const [maxPages, setMaxPages] = useState('3');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [search, setSearch] = useState('');
  const [persist, setPersist] = useState(false);

  async function runScan() {
    setLoading(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/admin/import-scan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ season, format, mode, maxPages: Number(maxPages), persist }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Scan failed');
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to scan AniList'); }
    finally { setLoading(false); }
  }

  const filtered = useMemo(() => (result?.records || []).filter((a) => `${a.title.english || ''} ${a.title.romaji} ${a.title.native || ''}`.toLowerCase().includes(search.toLowerCase())), [result, search]);

  function exportCsv() {
    if (!result) return;
    const rows = [['AniList ID','MAL ID','Title','Format','Season','Year','Episodes','Cover URL','Genres'], ...result.records.map((a) => [a.id, a.idMal || '', a.title.english || a.title.romaji, a.format || '', a.season || '', a.seasonYear || '', a.episodes || '', a.coverImage?.extraLarge || a.coverImage?.large || '', (a.genres || []).join('|')])];
    const csv = rows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'otikon-anilist-scan-preview.csv'; a.click(); URL.revokeObjectURL(url);
  }

  return <main className="section page-section import-page">
    <div className="eyebrow"><span/> OTIKON AWARD · DATA OPERATIONS</div>
    <h1 className="page-title">Import <em>& verify.</em></h1>
    <p className="lead">Scan AniList in paginated batches, inspect data quality, and optionally save source-backed records to PostgreSQL. Every imported title starts as NEEDS_REVIEW.</p>
    <div className="notice"><strong>Development-only admin tool.</strong> This route is intentionally unavailable in production until administrator authentication is implemented. This page and its scan API are disabled in production to avoid exposing unprotected admin functions.</div>

    <section className="import-card">
      <div className="import-card-head"><div><h2>Discovery scan</h2><p className="muted">Primary source: AniList GraphQL · Eligibility window: 2026</p></div><span className="source-pill">LIVE SOURCE</span></div>
      <div className="import-controls">
        <label>Discovery set<select value={mode} onChange={(e) => { setMode(e.target.value); if (e.target.value === 'continuing') { setSeason(''); setFormat(''); } }}><option value="year">2026 release records</option><option value="continuing">Currently releasing queue</option></select></label>
        <label>Season<select value={season} disabled={mode === 'continuing'} onChange={(e) => setSeason(e.target.value)}>{seasons.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Format<select value={format} disabled={mode === 'continuing'} onChange={(e) => setFormat(e.target.value)}>{formats.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Pages to scan<select value={maxPages} onChange={(e) => setMaxPages(e.target.value)}>{['1','3','5','10'].map((v) => <option key={v} value={v}>{v} pages (50/page)</option>)}</select></label>
      </div>
      <div className="scan-actions"><label className="persist-toggle"><input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)}/> Save imported records to PostgreSQL</label><button className="button" onClick={runScan} disabled={loading}>{loading ? 'Scanning AniList…' : persist ? 'Scan & save records' : 'Run preview scan'}</button><span className="muted">Scans sequentially with a short pause between pages.</span></div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>

    {result && <>
      <div className="import-stats">
        <div><span>Unique records scanned</span><b>{result.uniqueRecords.toLocaleString()}</b></div>
        <div><span>AniList source total</span><b>{result.sourceTotal.toLocaleString()}</b></div>
        <div><span>Pages scanned</span><b>{result.pagesScanned}</b></div>
        <div><span>More pages available</span><b>{result.hasMore ? 'Yes' : 'No'}</b></div>
      </div>
      <section className="import-card"><div className="import-card-head"><div><h2>Data quality review</h2><p className="muted">Missing fields in the records returned by this scan.</p></div><button className="button button-outline button-small" onClick={exportCsv}>Export CSV</button></div>
        <div className="quality-grid">{Object.entries(result.missing).map(([key,value]) => <div key={key}><span>Missing {key.replace(/[A-Z]/g, (m) => ` ${m.toLowerCase()}`)}</span><b>{value}</b></div>)}</div>
        <div className="format-breakdown"><strong>Formats in this batch</strong>{Object.entries(result.formatCounts).map(([key,value]) => <span key={key}>{key}: {value}</span>)}</div>
        <p className="muted scan-time">Scanned {new Date(result.scannedAt).toLocaleString()} · {result.source} · {result.persistence}{result.importJobId ? ` · Job ${result.importJobId} · ${result.createdCount} new / ${result.updatedCount} updated` : ''}</p>
      </section>
      <section className="import-card"><div className="import-card-head"><div><h2>Scanned anime records</h2><p className="muted">Showing {filtered.length} of {result.records.length} unique records in this batch.</p></div><input className="import-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this scan…" /></div>
        <div className="import-record-list">{filtered.map((a) => <article className="import-record" key={a.id}>{a.coverImage?.large || a.coverImage?.extraLarge ? <img src={a.coverImage.large || a.coverImage.extraLarge} alt=""/> : <div className="import-placeholder">O</div>}<div className="import-record-main"><strong>{a.title.english || a.title.romaji}</strong><span>{a.title.native || a.title.romaji}</span><small>AniList #{a.id}{a.idMal ? ` · MAL #${a.idMal}` : ''} · {a.format || 'Format unknown'} · {a.season || 'Season unknown'} {a.seasonYear || ''}</small></div><div className="record-tags"><span>{a.episodes ?? '?'} eps</span><span>{a.genres?.length || 0} genres</span></div></article>)}</div>
      </section>
      <div className="notice">{result.note}{result.hasMore ? ' More pages remain in the source result set; increase the page limit and run another scan to inspect further records.' : ''}</div>
    </>}
    <div className="notice import-next"><strong>Important:</strong> database saving requires PostgreSQL configured in .env and the Prisma migration applied. This imports anime metadata and preserves AniList source snapshots; it does not import characters/music, merge MAL records, or approve eligibility. Those require a configured database, source-policy checks and protected administrator accounts. The scan results are discovery evidence only.</div>
  </main>;
}

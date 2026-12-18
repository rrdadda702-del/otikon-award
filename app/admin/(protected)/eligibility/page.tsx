'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  History,
  Square,
  X,
  XCircle,
} from 'lucide-react';

interface EligibilityAnime {
  id: string;
  aniListId: number | null;
  malId: number | null;
  titleEnglish: string | null;
  titleRomaji: string;
  titleJapanese: string | null;
  format: string | null;
  releaseYear: number | null;
  releaseSeason: string | null;
  coverImageUrl: string | null;
  isRecap: boolean;
  displayEligibilityStatus: string;
  eligibility: {
    status: string;
    reason: string | null;
    has2026Premiere: boolean;
    has2026Episodes: boolean;
    isRecap: boolean;
    reviewedAt: string | null;
    reviewer: { username: string; role: string } | null;
  } | null;
}

interface HistoryEntry {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  has2026Premiere: boolean;
  has2026Episodes: boolean;
  isRecap: boolean;
  createdAt: string;
  anime?: { id: string; titleEnglish: string | null; titleRomaji: string };
  reviewer: { username: string; role: string } | null;
}

export default function AdminEligibilityPage() {
  const urlParams = useSearchParams();
  const [items, setItems] = useState<EligibilityAnime[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [recentHistory, setRecentHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [statusFilter, setStatusFilter] = useState(urlParams.get('status') || 'NEEDS_REVIEW');
  const [search, setSearch] = useState('');
  const [format, setFormat] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkReason, setBulkReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<EligibilityAnime | null>(null);
  const [reviewForm, setReviewForm] = useState({
    status: 'APPROVED',
    reason: '',
    has2026Premiere: true,
    has2026Episodes: true,
    isRecap: false,
  });
  const [historyModalAnime, setHistoryModalAnime] = useState<EligibilityAnime | null>(null);
  const [animeHistory, setAnimeHistory] = useState<HistoryEntry[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ status: statusFilter, page: String(page), pageSize: '20' });
      if (search.trim()) q.set('search', search.trim());
      if (format) q.set('format', format);

      const res = await fetch(`/api/admin/eligibility?${q.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load eligibility queue');
      setItems(json.items);
      setCounts(json.counts || {});
      setRecentHistory(json.recentHistory || []);
      setTotalPages(json.pagination.totalPages);
      setSelectedIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load eligibility queue');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, format, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function submitDecision(
    animeIds: string[],
    status: string,
    reason?: string,
    flags?: { has2026Premiere?: boolean; has2026Episodes?: boolean; isRecap?: boolean }
  ) {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          animeIds,
          status,
          reason: reason ?? null,
          ...flags,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to record eligibility decision');
      setNotice(`Updated eligibility for ${json.updatedCount} anime record(s) to ${status}.`);
      setReviewTarget(null);
      setBulkReason('');
      loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save eligibility decision');
    } finally {
      setSubmitting(false);
    }
  }

  async function openHistoryModal(item: EligibilityAnime) {
    setHistoryModalAnime(item);
    setAnimeHistory([]);
    try {
      const res = await fetch(`/api/admin/eligibility/${item.id}/history`);
      const json = await res.json();
      if (res.ok) setAnimeHistory(json.history || []);
    } catch {
      // ignore
    }
  }

  function openSingleReview(item: EligibilityAnime) {
    setReviewTarget(item);
    setReviewForm({
      status: item.displayEligibilityStatus === 'REJECTED' ? 'REJECTED' : 'APPROVED',
      reason: item.eligibility?.reason || '',
      has2026Premiere: item.eligibility?.has2026Premiere ?? item.releaseYear === 2026,
      has2026Episodes: item.eligibility?.has2026Episodes ?? item.releaseYear === 2026,
      isRecap: item.eligibility?.isRecap ?? item.isRecap,
    });
  }

  function badgeClass(displayStatus: string) {
    if (displayStatus === 'APPROVED') return 'status-pill status-approved';
    if (displayStatus === 'REJECTED') return 'status-pill status-rejected';
    if (displayStatus === 'PROVISIONAL' || displayStatus === 'DELAYED')
      return 'status-pill status-info';
    return 'status-pill status-review';
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">OTIKON 2026 · ELIGIBILITY POLICY</div>
          <h1>
            Eligibility <em>Review</em>
          </h1>
          <p>
            Imported anime always start as NEEDS_REVIEW. Verify 2026 release dates and approve or
            reject individually or in bulk.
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

      {/* Status tabs */}
      <div className="admin-stats-grid">
        {[
          { key: 'NEEDS_REVIEW', label: 'Needs Review', count: counts.NEEDS_REVIEW ?? 0 },
          { key: 'APPROVED', label: 'Approved', count: counts.APPROVED ?? 0 },
          { key: 'REJECTED', label: 'Rejected', count: counts.REJECTED ?? 0 },
          { key: 'ALL', label: 'All Records', count: (counts.NEEDS_REVIEW ?? 0) + (counts.APPROVED ?? 0) + (counts.REJECTED ?? 0) + (counts.PROVISIONAL ?? 0) + (counts.DELAYED ?? 0) },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setStatusFilter(tab.key);
              setPage(1);
            }}
            className="admin-stat-card"
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              borderColor: statusFilter === tab.key ? '#d8b76a' : '#28262b',
            }}
          >
            <span>{tab.label}</span>
            <strong>{tab.count.toLocaleString()}</strong>
            <small>{statusFilter === tab.key ? 'Active filter' : 'Click to filter'}</small>
          </button>
        ))}
      </div>

      <section className="admin-card">
        <div className="admin-filters-bar">
          <div className="admin-field" style={{ flex: '2 1 240px' }}>
            <label>Search Queue</label>
            <input
              className="admin-input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Title, Japanese title, AniList or MAL ID…"
            />
          </div>
          <div className="admin-field">
            <label>Status</label>
            <select
              className="admin-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
              <option value="APPROVED">APPROVED (ELIGIBLE)</option>
              <option value="REJECTED">REJECTED (INELIGIBLE)</option>
              <option value="PROVISIONAL">PROVISIONAL</option>
              <option value="DELAYED">DELAYED</option>
              <option value="ALL">ALL</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Format</label>
            <select
              className="admin-select"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Formats</option>
              {['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC'].map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bulk review bar */}
        {selectedIds.length > 0 && (
          <div
            className="admin-alert admin-alert-info"
            style={{ flexWrap: 'wrap', gap: 10 }}
          >
            <strong>{selectedIds.length} anime selected for bulk review</strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
              <input
                className="admin-input"
                style={{ width: 240 }}
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder="Shared review note (optional)…"
              />
              <button
                type="button"
                disabled={submitting}
                className="admin-btn admin-btn-success admin-btn-sm"
                onClick={() => submitDecision(selectedIds, 'APPROVED', bulkReason || 'Bulk approved for 2026 eligibility')}
              >
                <CheckCircle2 size={14} /> Bulk Approve
              </button>
              <button
                type="button"
                disabled={submitting}
                className="admin-btn admin-btn-danger admin-btn-sm"
                onClick={() => submitDecision(selectedIds, 'REJECTED', bulkReason || 'Bulk rejected as ineligible')}
              >
                <XCircle size={14} /> Bulk Reject
              </button>
              <button
                type="button"
                disabled={submitting}
                className="admin-btn admin-btn-outline admin-btn-sm"
                onClick={() => submitDecision(selectedIds, 'NEEDS_REVIEW', bulkReason || 'Returned to review queue')}
              >
                <Clock size={14} /> Reset Review
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="muted">Loading eligibility queue…</p>
        ) : items.length === 0 ? (
          <p className="muted">No anime records in this eligibility filter.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds(
                          selectedIds.length === items.length ? [] : items.map((i) => i.id)
                        )
                      }
                      style={{ background: 'none', border: 0, color: '#d8b76a', cursor: 'pointer' }}
                    >
                      {selectedIds.length === items.length && items.length > 0 ? (
                        <CheckSquare size={16} />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                  </th>
                  <th>Anime</th>
                  <th>Release</th>
                  <th>Status</th>
                  <th>Reviewer & Notes</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds((prev) =>
                            prev.includes(item.id)
                              ? prev.filter((x) => x !== item.id)
                              : [...prev, item.id]
                          )
                        }
                        style={{ background: 'none', border: 0, color: '#d8b76a', cursor: 'pointer' }}
                      >
                        {selectedIds.includes(item.id) ? (
                          <CheckSquare size={16} />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {item.coverImageUrl ? (
                          <img src={item.coverImageUrl} alt="" className="admin-thumb" />
                        ) : (
                          <div className="admin-thumb-placeholder">O</div>
                        )}
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {item.titleEnglish || item.titleRomaji}
                          </div>
                          <div className="muted" style={{ fontSize: 11 }}>
                            AniList #{item.aniListId ?? '—'} {item.malId ? `· MAL #${item.malId}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{item.format || '—'}</div>
                      <div className="muted">
                        {item.releaseSeason || ''} {item.releaseYear || '—'}
                      </div>
                    </td>
                    <td>
                      <span className={badgeClass(item.displayEligibilityStatus)}>
                        {item.displayEligibilityStatus}
                      </span>
                    </td>
                    <td style={{ maxWidth: 280 }}>
                      <div style={{ fontSize: 12 }}>
                        {item.eligibility?.reason || 'No review note yet.'}
                      </div>
                      {item.eligibility?.reviewer && (
                        <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>
                          By {item.eligibility.reviewer.username} ·{' '}
                          {item.eligibility.reviewedAt
                            ? new Date(item.eligibility.reviewedAt).toLocaleString()
                            : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={submitting}
                          className="admin-btn admin-btn-success admin-btn-sm"
                          onClick={() =>
                            submitDecision([item.id], 'APPROVED', 'Verified 2026 eligibility', {
                              has2026Premiere: item.releaseYear === 2026,
                              has2026Episodes: true,
                            })
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          className="admin-btn admin-btn-danger admin-btn-sm"
                          onClick={() =>
                            submitDecision([item.id], 'REJECTED', 'Did not meet 2026 criteria')
                          }
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => openSingleReview(item)}
                        >
                          Review
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => openHistoryModal(item)}
                          title="Eligibility history"
                        >
                          <History size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-pagination">
          <span>
            Page {page} of {totalPages}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Recent Global Eligibility Decisions */}
      <section className="admin-card">
        <div className="admin-card-header">
          <h2>Recent Eligibility Decisions</h2>
        </div>
        {recentHistory.length === 0 ? (
          <p className="muted">No eligibility decisions recorded yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Anime</th>
                  <th>Transition</th>
                  <th>Notes</th>
                  <th>Admin</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {recentHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{h.anime?.titleEnglish || h.anime?.titleRomaji || '—'}</td>
                    <td>
                      <span className="muted">{h.previousStatus || 'NONE'}</span> →{' '}
                      <strong style={{ color: '#d8b76a' }}>{h.newStatus}</strong>
                    </td>
                    <td>{h.reason || '—'}</td>
                    <td>{h.reviewer?.username || 'Admin'}</td>
                    <td className="muted">{new Date(h.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed Single Review Modal */}
      {reviewTarget && (
        <div className="admin-modal-backdrop" onClick={() => setReviewTarget(null)}>
          <div className="admin-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>Review: {reviewTarget.titleEnglish || reviewTarget.titleRomaji}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setReviewTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-field">
                <label>Decision Status</label>
                <select
                  className="admin-select"
                  value={reviewForm.status}
                  onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
                >
                  <option value="APPROVED">APPROVED (ELIGIBLE)</option>
                  <option value="REJECTED">REJECTED (INELIGIBLE)</option>
                  <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
                  <option value="PROVISIONAL">PROVISIONAL</option>
                  <option value="DELAYED">DELAYED</option>
                </select>
              </div>

              <div className="admin-field">
                <label>Review Notes / Reason</label>
                <textarea
                  rows={3}
                  className="admin-textarea"
                  value={reviewForm.reason}
                  onChange={(e) => setReviewForm({ ...reviewForm, reason: e.target.value })}
                  placeholder="Document episode air dates, format check, or rejection reason…"
                />
              </div>

              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={reviewForm.has2026Premiere}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, has2026Premiere: e.target.checked })
                  }
                />
                Premiered in 2026
              </label>

              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={reviewForm.has2026Episodes}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, has2026Episodes: e.target.checked })
                  }
                />
                Has verified 2026 episodes
              </label>

              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={reviewForm.isRecap}
                  onChange={(e) => setReviewForm({ ...reviewForm, isRecap: e.target.checked })}
                />
                Recap / compilation special
              </label>

              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setReviewTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  className="admin-btn admin-btn-gold"
                  onClick={() =>
                    submitDecision([reviewTarget.id], reviewForm.status, reviewForm.reason, {
                      has2026Premiere: reviewForm.has2026Premiere,
                      has2026Episodes: reviewForm.has2026Episodes,
                      isRecap: reviewForm.isRecap,
                    })
                  }
                >
                  {submitting ? 'Saving…' : 'Save Decision'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Per-Anime Eligibility History Modal */}
      {historyModalAnime && (
        <div className="admin-modal-backdrop" onClick={() => setHistoryModalAnime(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>
                Eligibility History:{' '}
                {historyModalAnime.titleEnglish || historyModalAnime.titleRomaji}
              </h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setHistoryModalAnime(null)}
              >
                <X size={16} />
              </button>
            </div>
            {animeHistory.length === 0 ? (
              <p className="muted">No eligibility history entries for this anime yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Previous</th>
                      <th>New</th>
                      <th>Reason</th>
                      <th>Reviewer</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {animeHistory.map((h) => (
                      <tr key={h.id}>
                        <td>{h.previousStatus || 'NONE'}</td>
                        <td style={{ color: '#d8b76a', fontWeight: 600 }}>{h.newStatus}</td>
                        <td>{h.reason || '—'}</td>
                        <td>{h.reviewer?.username || 'Admin'}</td>
                        <td className="muted">{new Date(h.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

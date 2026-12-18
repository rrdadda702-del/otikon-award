'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CheckSquare,
  Edit3,
  Eye,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface AnimeItem {
  id: string;
  aniListId: number | null;
  malId: number | null;
  titleEnglish: string | null;
  titleRomaji: string;
  titleJapanese: string | null;
  synopsis: string | null;
  format: string | null;
  status: string | null;
  releaseYear: number | null;
  releaseSeason: string | null;
  announcedEpisodes: number | null;
  confirmedEpisodes: number | null;
  duration: number | null;
  sourceMaterial: string | null;
  originalCreator: string | null;
  officialWebsite: string | null;
  trailerUrl: string | null;
  coverImageUrl: string | null;
  bannerImageUrl: string | null;
  averageScore: number | null;
  popularity: number | null;
  isRecap: boolean;
  dataSource: string;
  verificationStatus: string;
  updatedAt: string;
  genres: { name: string }[];
  eligibility: { status: string; reason: string | null; reviewedAt: string | null } | null;
  _count: { nominations: number };
}

const FORMATS = ['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC'];
const SEASONS = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];
const STATUSES = ['FINISHED', 'RELEASING', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS'];

const emptyForm = {
  aniListId: '',
  malId: '',
  titleEnglish: '',
  titleRomaji: '',
  titleJapanese: '',
  synopsis: '',
  format: 'TV',
  status: 'RELEASING',
  releaseYear: '2026',
  releaseSeason: 'SPRING',
  announcedEpisodes: '',
  confirmedEpisodes: '',
  duration: '',
  sourceMaterial: '',
  originalCreator: '',
  officialWebsite: '',
  trailerUrl: '',
  coverImageUrl: '',
  bannerImageUrl: '',
  averageScore: '',
  isRecap: false,
  verificationStatus: 'VERIFIED',
  genresText: '',
  allowDuplicateTitle: false,
};

export default function AdminAnimePage() {
  const urlParams = useSearchParams();
  const [items, setItems] = useState<AnimeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState(urlParams.get('search') || '');
  const [year, setYear] = useState('');
  const [format, setFormat] = useState('');
  const [season, setSeason] = useState('');
  const [genre, setGenre] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [availableGenres, setAvailableGenres] = useState<string[]>([]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [canBulkDelete, setCanBulkDelete] = useState(false);

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [detailAnime, setDetailAnime] = useState<Record<string, unknown> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnimeItem | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  useEffect(() => {
    fetch('/api/admin/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.permissions?.canBulkDeleteAnime) setCanBulkDelete(true);
      })
      .catch(() => {});
  }, []);

  const loadAnime = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({
        page: String(page),
        pageSize: '20',
        sortBy,
        sortOrder,
      });
      if (search.trim()) q.set('search', search.trim());
      if (year) q.set('year', year);
      if (format) q.set('format', format);
      if (season) q.set('season', season);
      if (genre) q.set('genre', genre);
      if (eligibility) q.set('eligibility', eligibility);

      const res = await fetch(`/api/admin/anime?${q.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load anime');
      setItems(json.items);
      setTotal(json.pagination.total);
      setTotalPages(json.pagination.totalPages);
      setAvailableYears(json.filters.years || []);
      setAvailableGenres(json.filters.genres || []);
      setSelectedIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch anime');
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, search, year, format, season, genre, eligibility]);

  useEffect(() => {
    loadAnime();
  }, [loadAnime]);

  function openAddModal() {
    setForm(emptyForm);
    setEditingId(null);
    setModalMode('add');
  }

  function openEditModal(item: AnimeItem) {
    setForm({
      aniListId: item.aniListId ? String(item.aniListId) : '',
      malId: item.malId ? String(item.malId) : '',
      titleEnglish: item.titleEnglish || '',
      titleRomaji: item.titleRomaji,
      titleJapanese: item.titleJapanese || '',
      synopsis: item.synopsis || '',
      format: item.format || '',
      status: item.status || '',
      releaseYear: item.releaseYear ? String(item.releaseYear) : '',
      releaseSeason: item.releaseSeason || '',
      announcedEpisodes: item.announcedEpisodes !== null ? String(item.announcedEpisodes) : '',
      confirmedEpisodes: item.confirmedEpisodes !== null ? String(item.confirmedEpisodes) : '',
      duration: item.duration !== null ? String(item.duration) : '',
      sourceMaterial: item.sourceMaterial || '',
      originalCreator: item.originalCreator || '',
      officialWebsite: item.officialWebsite || '',
      trailerUrl: item.trailerUrl || '',
      coverImageUrl: item.coverImageUrl || '',
      bannerImageUrl: item.bannerImageUrl || '',
      averageScore: item.averageScore !== null ? String(item.averageScore) : '',
      isRecap: item.isRecap,
      verificationStatus: item.verificationStatus || 'VERIFIED',
      genresText: item.genres.map((g) => g.name).join(', '),
      allowDuplicateTitle: false,
    });
    setEditingId(item.id);
    setModalMode('edit');
  }

  async function openDetailModal(id: string) {
    try {
      const res = await fetch(`/api/admin/anime/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load anime details');
      setDetailAnime(json.anime);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load details');
    }
  }

  async function handleImageUpload(field: 'coverImageUrl' | 'bannerImageUrl', file: File) {
    setUploadingImage(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Image upload failed');
      setForm((prev) => ({ ...prev, [field]: json.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveAnime(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      aniListId: form.aniListId ? Number(form.aniListId) : null,
      malId: form.malId ? Number(form.malId) : null,
      titleEnglish: form.titleEnglish || null,
      titleRomaji: form.titleRomaji,
      titleJapanese: form.titleJapanese || null,
      synopsis: form.synopsis || null,
      format: form.format || null,
      status: form.status || null,
      releaseYear: form.releaseYear ? Number(form.releaseYear) : null,
      releaseSeason: form.releaseSeason || null,
      announcedEpisodes: form.announcedEpisodes ? Number(form.announcedEpisodes) : null,
      confirmedEpisodes: form.confirmedEpisodes ? Number(form.confirmedEpisodes) : null,
      duration: form.duration ? Number(form.duration) : null,
      sourceMaterial: form.sourceMaterial || null,
      originalCreator: form.originalCreator || null,
      officialWebsite: form.officialWebsite || null,
      trailerUrl: form.trailerUrl || null,
      coverImageUrl: form.coverImageUrl || null,
      bannerImageUrl: form.bannerImageUrl || null,
      averageScore: form.averageScore ? Number(form.averageScore) : null,
      isRecap: form.isRecap,
      verificationStatus: form.verificationStatus,
      genres: form.genresText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean),
      allowDuplicateTitle: form.allowDuplicateTitle,
    };

    try {
      const url = modalMode === 'edit' && editingId ? `/api/admin/anime/${editingId}` : '/api/admin/anime';
      const method = modalMode === 'edit' ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save anime');

      setModalMode(null);
      setNotice(modalMode === 'edit' ? 'Anime record updated.' : 'Anime record added to PostgreSQL.');
      loadAnime();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save anime');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setError('');
    try {
      const res = await fetch(`/api/admin/anime/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Delete failed');
      setDeleteTarget(null);
      setNotice(`Deleted "${deleteTarget.titleEnglish || deleteTarget.titleRomaji}".`);
      loadAnime();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to delete anime');
      setDeleteTarget(null);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setError('');
    try {
      const res = await fetch('/api/admin/anime', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ animeIds: selectedIds, confirmation: 'CONFIRM_BULK_DELETE' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Bulk delete failed');
      setBulkDeleteConfirm(false);
      setNotice(`Bulk deleted ${json.deletedCount} anime records.`);
      loadAnime();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bulk delete failed');
      setBulkDeleteConfirm(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    if (selectedIds.length === items.length) setSelectedIds([]);
    else setSelectedIds(items.map((i) => i.id));
  }

  function eligibilityClass(status?: string) {
    if (status === 'ELIGIBLE') return 'status-pill status-approved';
    if (status === 'INELIGIBLE') return 'status-pill status-rejected';
    if (status === 'PROVISIONAL' || status === 'DELAYED') return 'status-pill status-info';
    return 'status-pill status-review';
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">CATALOGUE ADMINISTRATION</div>
          <h1>
            Anime <em>Management</em>
          </h1>
          <p>Search, inspect, edit, add, and verify all anime records stored in PostgreSQL.</p>
        </div>
        <div className="admin-actions-row">
          {canBulkDelete && selectedIds.length > 0 && (
            <button
              type="button"
              className="admin-btn admin-btn-danger"
              onClick={() => setBulkDeleteConfirm(true)}
            >
              <Trash2 size={14} /> Bulk Delete ({selectedIds.length})
            </button>
          )}
          <button type="button" className="admin-btn admin-btn-gold" onClick={openAddModal}>
            <Plus size={14} /> Add Anime Manually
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

      <section className="admin-card">
        <div className="admin-filters-bar">
          <div className="admin-field" style={{ flex: '2 1 220px' }}>
            <label>Search English / Romaji / Japanese / ID</label>
            <div style={{ position: 'relative' }}>
              <input
                className="admin-input"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Title, Japanese title, AniList ID or MAL ID…"
              />
            </div>
          </div>

          <div className="admin-field">
            <label>Year</label>
            <select
              className="admin-select"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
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
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label>Season</label>
            <select
              className="admin-select"
              value={season}
              onChange={(e) => {
                setSeason(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Seasons</option>
              {SEASONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label>Genre</label>
            <select
              className="admin-select"
              value={genre}
              onChange={(e) => {
                setGenre(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Genres</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label>Eligibility</label>
            <select
              className="admin-select"
              value={eligibility}
              onChange={(e) => {
                setEligibility(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="NEEDS_REVIEW">Needs Review</option>
              <option value="APPROVED">Approved (ELIGIBLE)</option>
              <option value="REJECTED">Rejected (INELIGIBLE)</option>
              <option value="PROVISIONAL">Provisional</option>
              <option value="DELAYED">Delayed</option>
            </select>
          </div>

          <div className="admin-field">
            <label>Sort By</label>
            <select
              className="admin-select"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':');
                setSortBy(sb);
                setSortOrder(so as 'asc' | 'desc');
                setPage(1);
              }}
            >
              <option value="updatedAt:desc">Recently Updated</option>
              <option value="title:asc">Title (A → Z)</option>
              <option value="title:desc">Title (Z → A)</option>
              <option value="releaseYear:desc">Year (Newest)</option>
              <option value="averageScore:desc">Score (Highest)</option>
              <option value="popularity:desc">Popularity</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading anime records…</p>
        ) : items.length === 0 ? (
          <div style={{ padding: '32px 0', textAlign: 'center' }}>
            <Search size={28} color="#847f86" />
            <p className="muted">No anime records match the current filters.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>
                    <button
                      type="button"
                      onClick={toggleAll}
                      style={{ background: 'none', border: 0, color: '#d8b76a', cursor: 'pointer' }}
                      aria-label="Select all on page"
                    >
                      {selectedIds.length === items.length && items.length > 0 ? (
                        <CheckSquare size={16} />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                  </th>
                  <th>Anime</th>
                  <th>IDs</th>
                  <th>Release</th>
                  <th>Genres</th>
                  <th>Eligibility</th>
                  <th>Verification</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        style={{ background: 'none', border: 0, color: '#d8b76a', cursor: 'pointer' }}
                        aria-label={`Select ${item.titleRomaji}`}
                      >
                        {selectedIds.includes(item.id) ? (
                          <CheckSquare size={16} />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {item.coverImageUrl ? (
                          <img src={item.coverImageUrl} alt="" className="admin-thumb" />
                        ) : (
                          <div className="admin-thumb-placeholder">O</div>
                        )}
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {item.titleEnglish || item.titleRomaji}
                          </div>
                          {item.titleEnglish && item.titleEnglish !== item.titleRomaji && (
                            <div className="muted">{item.titleRomaji}</div>
                          )}
                          {item.titleJapanese && (
                            <div style={{ fontSize: 11, color: '#8f8a90' }}>
                              {item.titleJapanese}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 11 }}>
                      <div>AniList: {item.aniListId ?? '—'}</div>
                      <div className="muted">MAL: {item.malId ?? '—'}</div>
                    </td>
                    <td>
                      <div>{item.format || '—'}</div>
                      <div className="muted">
                        {item.releaseSeason || ''} {item.releaseYear || '—'}
                      </div>
                    </td>
                    <td style={{ maxWidth: 180 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {item.genres.slice(0, 3).map((g) => (
                          <span
                            key={g.name}
                            style={{
                              fontSize: 10,
                              padding: '2px 6px',
                              border: '1px solid #302d36',
                              borderRadius: 4,
                            }}
                          >
                            {g.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={eligibilityClass(item.eligibility?.status)}>
                        {item.eligibility?.status === 'ELIGIBLE'
                          ? 'APPROVED'
                          : item.eligibility?.status === 'INELIGIBLE'
                            ? 'REJECTED'
                            : item.eligibility?.status || 'NEEDS_REVIEW'}
                      </span>
                    </td>
                    <td>
                      <span className="status-pill">{item.verificationStatus}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => openDetailModal(item.id)}
                          title="View details"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() => openEditModal(item)}
                          title="Edit anime"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger admin-btn-sm"
                          onClick={() => setDeleteTarget(item)}
                          title="Delete anime"
                        >
                          <Trash2 size={13} />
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
            Showing page {page} of {totalPages} ({total.toLocaleString()} total anime)
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Modal */}
      {modalMode && (
        <div className="admin-modal-backdrop" onClick={() => setModalMode(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>{modalMode === 'edit' ? 'Edit Anime Record' : 'Add Anime Manually'}</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAnime} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Romaji Title *</label>
                  <input
                    className="admin-input"
                    required
                    value={form.titleRomaji}
                    onChange={(e) => setForm({ ...form, titleRomaji: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>English Title</label>
                  <input
                    className="admin-input"
                    value={form.titleEnglish}
                    onChange={(e) => setForm({ ...form, titleEnglish: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Japanese Title</label>
                  <input
                    className="admin-input"
                    value={form.titleJapanese}
                    onChange={(e) => setForm({ ...form, titleJapanese: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Verification Status</label>
                  <select
                    className="admin-select"
                    value={form.verificationStatus}
                    onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}
                  >
                    <option value="VERIFIED">VERIFIED (Protected from incomplete imports)</option>
                    <option value="UNVERIFIED">UNVERIFIED</option>
                    <option value="NEEDS_CORRECTION">NEEDS_CORRECTION</option>
                  </select>
                </div>
              </div>

              <div className="admin-grid-3">
                <div className="admin-field">
                  <label>AniList ID</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={form.aniListId}
                    onChange={(e) => setForm({ ...form, aniListId: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>MAL ID</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={form.malId}
                    onChange={(e) => setForm({ ...form, malId: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Average Score (0-100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="admin-input"
                    value={form.averageScore}
                    onChange={(e) => setForm({ ...form, averageScore: e.target.value })}
                  />
                </div>
              </div>

              <div className="admin-grid-3">
                <div className="admin-field">
                  <label>Format</label>
                  <select
                    className="admin-select"
                    value={form.format}
                    onChange={(e) => setForm({ ...form, format: e.target.value })}
                  >
                    <option value="">Unspecified</option>
                    {FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Release Season</label>
                  <select
                    className="admin-select"
                    value={form.releaseSeason}
                    onChange={(e) => setForm({ ...form, releaseSeason: e.target.value })}
                  >
                    <option value="">Unspecified</option>
                    {SEASONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Release Year</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={form.releaseYear}
                    onChange={(e) => setForm({ ...form, releaseYear: e.target.value })}
                  />
                </div>
              </div>

              <div className="admin-grid-3">
                <div className="admin-field">
                  <label>Airing Status</label>
                  <select
                    className="admin-select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="">Unspecified</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Announced Episodes</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={form.announcedEpisodes}
                    onChange={(e) => setForm({ ...form, announcedEpisodes: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Confirmed Episodes</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={form.confirmedEpisodes}
                    onChange={(e) => setForm({ ...form, confirmedEpisodes: e.target.value })}
                  />
                </div>
              </div>

              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Cover Image URL (or upload below)</label>
                  <input
                    className="admin-input"
                    value={form.coverImageUrl}
                    onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                    placeholder="https://... or /uploads/admin/..."
                  />
                  <label
                    className="admin-btn admin-btn-outline admin-btn-sm"
                    style={{ marginTop: 4, width: 'fit-content' }}
                  >
                    <Upload size={12} /> {uploadingImage ? 'Uploading…' : 'Upload Cover Image'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload('coverImageUrl', f);
                      }}
                    />
                  </label>
                </div>

                <div className="admin-field">
                  <label>Banner Image URL</label>
                  <input
                    className="admin-input"
                    value={form.bannerImageUrl}
                    onChange={(e) => setForm({ ...form, bannerImageUrl: e.target.value })}
                    placeholder="https://... or /uploads/admin/..."
                  />
                  <label
                    className="admin-btn admin-btn-outline admin-btn-sm"
                    style={{ marginTop: 4, width: 'fit-content' }}
                  >
                    <Upload size={12} /> Upload Banner Image
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload('bannerImageUrl', f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="admin-field">
                <label>Genres (comma-separated)</label>
                <input
                  className="admin-input"
                  value={form.genresText}
                  onChange={(e) => setForm({ ...form, genresText: e.target.value })}
                  placeholder="Action, Drama, Fantasy"
                />
              </div>

              <div className="admin-field">
                <label>Synopsis</label>
                <textarea
                  rows={4}
                  className="admin-textarea"
                  value={form.synopsis}
                  onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={form.isRecap}
                    onChange={(e) => setForm({ ...form, isRecap: e.target.checked })}
                  />
                  Mark as Recap compilation
                </label>
                {modalMode === 'add' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={form.allowDuplicateTitle}
                      onChange={(e) =>
                        setForm({ ...form, allowDuplicateTitle: e.target.checked })
                      }
                    />
                    Allow duplicate title if intentional
                  </label>
                )}
              </div>

              <div className="admin-actions-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setModalMode(null)}
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="admin-btn admin-btn-gold">
                  {saving ? 'Saving…' : modalMode === 'edit' ? 'Save Changes' : 'Create Anime'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailAnime && (
        <div className="admin-modal-backdrop" onClick={() => setDetailAnime(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>{String(detailAnime.titleEnglish || detailAnime.titleRomaji)}</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setDetailAnime(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              {detailAnime.coverImageUrl ? (
                <img
                  src={String(detailAnime.coverImageUrl)}
                  alt=""
                  style={{ width: 150, height: 215, objectFit: 'cover', borderRadius: 8 }}
                />
              ) : null}
              <div style={{ flex: 1, minWidth: 240, fontSize: 13, lineHeight: 1.7 }}>
                <div>
                  <strong>Romaji:</strong> {String(detailAnime.titleRomaji)}
                </div>
                <div>
                  <strong>Japanese:</strong> {String(detailAnime.titleJapanese || '—')}
                </div>
                <div>
                  <strong>AniList ID:</strong> {String(detailAnime.aniListId || '—')} ·{' '}
                  <strong>MAL ID:</strong> {String(detailAnime.malId || '—')}
                </div>
                <div>
                  <strong>Format / Season:</strong> {String(detailAnime.format || '—')} ·{' '}
                  {String(detailAnime.releaseSeason || '')} {String(detailAnime.releaseYear || '—')}
                </div>
                <div>
                  <strong>Episodes:</strong> {String(detailAnime.confirmedEpisodes ?? detailAnime.announcedEpisodes ?? 'TBA')} ·{' '}
                  <strong>Score:</strong> {String(detailAnime.averageScore ?? 'N/A')}%
                </div>
                <div>
                  <strong>Verification:</strong> {String(detailAnime.verificationStatus)}
                </div>
                <p style={{ color: '#c5c0ba', marginTop: 10 }}>
                  {String(detailAnime.synopsis || 'No synopsis recorded.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Delete Confirmation */}
      {deleteTarget && (
        <div className="admin-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="admin-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>Confirm Anime Deletion</h2>
            <p style={{ fontSize: 13, color: '#cbc6be', lineHeight: 1.6 }}>
              Are you sure you want to permanently delete{' '}
              <strong>{deleteTarget.titleEnglish || deleteTarget.titleRomaji}</strong>? This action
              is audited and cannot be undone.
            </p>
            <div className="admin-actions-row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
              <button
                type="button"
                className="admin-btn admin-btn-outline"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                onClick={handleConfirmDelete}
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation */}
      {bulkDeleteConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setBulkDeleteConfirm(false)}>
          <div className="admin-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>Confirm Bulk Deletion</h2>
            <p style={{ fontSize: 13, color: '#cbc6be', lineHeight: 1.6 }}>
              You are about to delete <strong>{selectedIds.length}</strong> selected anime records.
              Records with cast votes cannot be deleted.
            </p>
            <div className="admin-actions-row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
              <button
                type="button"
                className="admin-btn admin-btn-outline"
                onClick={() => setBulkDeleteConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                onClick={handleBulkDelete}
              >
                Confirm Bulk Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

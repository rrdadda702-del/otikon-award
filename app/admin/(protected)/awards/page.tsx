'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';

interface Edition {
  id: string;
  year: number;
  name: string;
  eligibilityStart: string;
  eligibilityEnd: string;
  votingOpensAt: string | null;
  votingClosesAt: string;
  votingManuallyClosed: boolean;
  _count: { categories: number };
}

interface Category {
  id: string;
  editionId: string;
  slug: string;
  name: string;
  groupName: string;
  description: string | null;
  eligibilityRequirements: string | null;
  nomineeType: 'ANIME' | 'CHARACTER' | 'PERSON' | 'MUSIC' | 'STUDIO';
  sortOrder: number;
  active: boolean;
  edition: { id: string; year: number; name: string };
  _count: { nominations: number; suggestions: number; votes: number };
}

interface NominationItem {
  id: string;
  categoryId: string;
  animeId: string | null;
  nomineeLabel: string;
  nomineeSubtitle: string | null;
  imageUrl: string | null;
  description: string | null;
  reason: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  verificationStatus: string;
  removedAt: string | null;
  removedReason: string | null;
  category: { id: string; name: string; groupName: string; nomineeType: string };
  anime: {
    id: string;
    titleEnglish: string | null;
    titleRomaji: string;
    coverImageUrl: string | null;
  } | null;
  _count: { votes: number };
}

interface SuggestionItem {
  id: string;
  categoryId: string;
  nomineeType: string;
  nomineeLabel: string;
  explanation: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
  user: { username: string };
  category: { id: string; name: string };
  anime: { id: string; coverImageUrl: string | null } | null;
}

interface EligibleCandidate {
  id: string;
  aniListId: number | null;
  titleEnglish: string | null;
  titleRomaji: string;
  displayTitle: string;
  format: string | null;
  releaseSeason: string | null;
  releaseYear: number | null;
  coverImageUrl: string | null;
  averageScore: number | null;
  alreadyNominated: boolean;
}

const GROUPS = ['ANIME AWARDS', 'CHARACTER AWARDS', 'MUSIC AWARDS', 'TECHNICAL AWARDS'];
const NOMINEE_TYPES = ['ANIME', 'CHARACTER', 'PERSON', 'MUSIC', 'STUDIO'];

export default function AdminAwardsPage() {
  const [tab, setTab] = useState<'categories' | 'nominations' | 'suggestions'>('categories');
  const [editions, setEditions] = useState<Edition[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [nominations, setNominations] = useState<NominationItem[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [nomSearch, setNomSearch] = useState('');
  const [includeRemoved, setIncludeRemoved] = useState(false);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({
    editionId: '',
    slug: '',
    name: '',
    groupName: 'ANIME AWARDS',
    description: '',
    eligibilityRequirements: '',
    nomineeType: 'ANIME',
    sortOrder: '0',
    active: true,
  });

  // Edition modal
  const [editionModalOpen, setEditionModalOpen] = useState(false);
  const [editionForm, setEditionForm] = useState({
    id: '',
    year: '2026',
    name: 'OTIKON AWARD 2026',
    eligibilityStart: '2026-01-01',
    eligibilityEnd: '2026-12-31',
    votingOpensAt: '',
    votingClosesAt: '2027-01-25',
  });

  // Add / Edit nomination modal
  const [nomModalOpen, setNomModalOpen] = useState(false);
  const [editingNom, setEditingNom] = useState<NominationItem | null>(null);
  const [nomForm, setNomForm] = useState({
    categoryId: '',
    animeId: '',
    nomineeLabel: '',
    nomineeSubtitle: '',
    imageUrl: '',
    description: '',
    reason: '',
    sourceName: '',
    sourceUrl: '',
    verificationStatus: 'VERIFIED',
  });
  const [uploadingImage, setUploadingImage] = useState(false);

  // Eligible Candidates modal (never capped to 4-5!)
  const [eligibleModalCatId, setEligibleModalCatId] = useState('');
  const [eligibleCandidates, setEligibleCandidates] = useState<EligibleCandidate[]>([]);
  const [selectedEligibleIds, setSelectedEligibleIds] = useState<string[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [awRes, nomRes] = await Promise.all([
        fetch('/api/admin/awards'),
        fetch(
          `/api/admin/nominations?${new URLSearchParams({
            ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
            ...(includeRemoved ? { includeRemoved: 'true' } : {}),
            ...(nomSearch.trim() ? { search: nomSearch.trim() } : {}),
          }).toString()}`
        ),
      ]);
      const awJson = await awRes.json();
      const nomJson = await nomRes.json();
      if (!awRes.ok) throw new Error(awJson.error || 'Failed to load awards');
      if (!nomRes.ok) throw new Error(nomJson.error || 'Failed to load nominations');

      setEditions(awJson.editions || []);
      setCategories(awJson.categories || []);
      setNominations(nomJson.nominations || []);
      setSuggestions(nomJson.suggestions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load awards & nominations');
    } finally {
      setLoading(false);
    }
  }, [selectedCategoryId, includeRemoved, nomSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleInitialize2026() {
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/awards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'INITIALIZE_2026' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Initialization failed');
      setNotice(`OTIKON 2026 Edition initialized (${json.createdCategories} new categories created).`);
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Initialization failed');
    }
  }

  function openNewCategory() {
    setEditingCategory(null);
    setCatForm({
      editionId: editions[0]?.id || '',
      slug: '',
      name: '',
      groupName: 'ANIME AWARDS',
      description: '',
      eligibilityRequirements: '',
      nomineeType: 'ANIME',
      sortOrder: String(categories.length + 1),
      active: true,
    });
    setCatModalOpen(true);
  }

  function openEditCategory(c: Category) {
    setEditingCategory(c);
    setCatForm({
      editionId: c.editionId,
      slug: c.slug,
      name: c.name,
      groupName: c.groupName,
      description: c.description || '',
      eligibilityRequirements: c.eligibilityRequirements || '',
      nomineeType: c.nomineeType,
      sortOrder: String(c.sortOrder),
      active: c.active,
    });
    setCatModalOpen(true);
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const payload = {
      ...(editingCategory ? { id: editingCategory.id } : {}),
      editionId: catForm.editionId,
      slug:
        catForm.slug ||
        catForm.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
      name: catForm.name,
      groupName: catForm.groupName,
      description: catForm.description || null,
      eligibilityRequirements: catForm.eligibilityRequirements || null,
      nomineeType: catForm.nomineeType,
      sortOrder: Number(catForm.sortOrder) || 0,
      active: catForm.active,
    };

    try {
      const res = await fetch('/api/admin/awards', {
        method: editingCategory ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save category');
      setCatModalOpen(false);
      setNotice(editingCategory ? 'Category updated.' : 'Category created.');
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save category');
    }
  }

  async function toggleCategoryActive(c: Category) {
    try {
      const res = await fetch('/api/admin/awards', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, active: !c.active }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed');
      setNotice(`${c.name} is now ${!c.active ? 'active' : 'inactive'}.`);
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to toggle category');
    }
  }

  async function saveEdition(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/admin/awards', {
        method: editionForm.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'EDITION',
          ...(editionForm.id ? { id: editionForm.id } : {}),
          year: Number(editionForm.year),
          name: editionForm.name,
          eligibilityStart: editionForm.eligibilityStart,
          eligibilityEnd: editionForm.eligibilityEnd,
          votingOpensAt: editionForm.votingOpensAt || null,
          votingClosesAt: editionForm.votingClosesAt,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save edition');
      setEditionModalOpen(false);
      setNotice('Award edition saved.');
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save edition');
    }
  }

  async function openEligibleCandidates(categoryId: string) {
    setEligibleModalCatId(categoryId);
    setLoadingCandidates(true);
    setSelectedEligibleIds([]);
    try {
      const res = await fetch(
        `/api/admin/nominations?eligibleCandidatesForCategoryId=${encodeURIComponent(categoryId)}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load eligible candidates');
      const list = (json.candidates || []) as EligibleCandidate[];
      setEligibleCandidates(list);
      // Pre-select ALL not-yet-nominated eligible anime (never capped to 4-5!)
      setSelectedEligibleIds(list.filter((c) => !c.alreadyNominated).map((c) => c.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load eligible candidates');
      setEligibleModalCatId('');
    } finally {
      setLoadingCandidates(false);
    }
  }

  async function nominateSelectedEligible(allEligible = false) {
    if (!eligibleModalCatId) return;
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/nominations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          allEligible
            ? { categoryId: eligibleModalCatId, nominateAllEligible: true }
            : { categoryId: eligibleModalCatId, animeIds: selectedEligibleIds }
        ),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Bulk nomination failed');
      setEligibleModalCatId('');
      setTab('nominations');
      setNotice(
        `Added ${json.createdCount} nominations with artwork (${json.skippedDuplicates} already nominated skipped).`
      );
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to add nominations');
    }
  }

  async function handleNominationImageUpload(file: File) {
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      setNomForm((prev) => ({ ...prev, imageUrl: json.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploadingImage(false);
    }
  }

  async function saveNominationModal(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const isEdit = Boolean(editingNom);
      const res = await fetch('/api/admin/nominations', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingNom ? { id: editingNom.id } : { animeId: nomForm.animeId || null }),
          categoryId: nomForm.categoryId,
          nomineeLabel: nomForm.nomineeLabel,
          nomineeSubtitle: nomForm.nomineeSubtitle || null,
          imageUrl: nomForm.imageUrl || null,
          description: nomForm.description || null,
          reason: nomForm.reason || null,
          sourceName: nomForm.sourceName || null,
          sourceUrl: nomForm.sourceUrl || null,
          verificationStatus: nomForm.verificationStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save nomination');
      setNomModalOpen(false);
      setEditingNom(null);
      setNotice(isEdit ? `Updated "${nomForm.nomineeLabel}".` : `Added nomination "${nomForm.nomineeLabel}".`);
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save nomination');
    }
  }

  async function toggleVerifyNomination(nom: NominationItem) {
    const nextStatus = nom.verificationStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED';
    try {
      const res = await fetch('/api/admin/nominations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: nom.id, verificationStatus: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Verification toggle failed');
      setNotice(`Marked "${nom.nomineeLabel}" as ${nextStatus}.`);
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update verification status');
    }
  }

  async function removeNomination(id: string) {
    try {
      const res = await fetch(`/api/admin/nominations?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Remove failed');
      setNotice(
        json.softRemoved
          ? 'Nomination soft-removed while preserving existing vote integrity.'
          : 'Nomination removed.'
      );
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to remove nomination');
    }
  }

  async function reviewSuggestion(
    suggestion: SuggestionItem,
    status: 'APPROVED' | 'REJECTED'
  ) {
    try {
      const res = await fetch('/api/admin/nominations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestionId: suggestion.id,
          status,
          createNominationOnApprove: status === 'APPROVED',
          imageUrl: suggestion.anime?.coverImageUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Review failed');
      setNotice(`Suggestion "${suggestion.nomineeLabel}" marked ${status}.`);
      loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to review suggestion');
    }
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">OTIKON AWARD · CATEGORIES & NOMINATIONS</div>
          <h1>
            Awards <em>Management</em>
          </h1>
          <p>
            Configure editions, categories, eligibility rules, and nominate all eligible entries
            with artwork.
          </p>
        </div>
        <div className="admin-actions-row">
          {editions.length === 0 && (
            <button type="button" className="admin-btn admin-btn-gold" onClick={handleInitialize2026}>
              <Sparkles size={14} /> Initialize OTIKON 2026 Edition & Categories
            </button>
          )}
          <button
            type="button"
            className="admin-btn admin-btn-outline"
            onClick={() => {
              const ed = editions[0];
              setEditionForm({
                id: ed?.id || '',
                year: String(ed?.year || 2026),
                name: ed?.name || 'OTIKON AWARD 2026',
                eligibilityStart: ed ? ed.eligibilityStart.slice(0, 10) : '2026-01-01',
                eligibilityEnd: ed ? ed.eligibilityEnd.slice(0, 10) : '2026-12-31',
                votingOpensAt: ed?.votingOpensAt ? ed.votingOpensAt.slice(0, 10) : '',
                votingClosesAt: ed ? ed.votingClosesAt.slice(0, 10) : '2027-01-25',
              });
              setEditionModalOpen(true);
            }}
          >
            Configure Edition
          </button>
          <button type="button" className="admin-btn admin-btn-outline" onClick={openNewCategory}>
            <Plus size={14} /> New Category
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-gold"
            onClick={() => {
              setEditingNom(null);
              setNomForm({
                categoryId: categories[0]?.id || '',
                animeId: '',
                nomineeLabel: '',
                nomineeSubtitle: '',
                imageUrl: '',
                description: '',
                reason: '',
                sourceName: '',
                sourceUrl: '',
                verificationStatus: 'VERIFIED',
              });
              setNomModalOpen(true);
            }}
          >
            <Plus size={14} /> Add Nomination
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

      {/* Navigation Tabs */}
      <div className="admin-actions-row" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`admin-btn ${tab === 'categories' ? 'admin-btn-gold' : 'admin-btn-outline'}`}
          onClick={() => setTab('categories')}
        >
          Categories ({categories.length})
        </button>
        <button
          type="button"
          className={`admin-btn ${tab === 'nominations' ? 'admin-btn-gold' : 'admin-btn-outline'}`}
          onClick={() => setTab('nominations')}
        >
          Nominations ({nominations.length})
        </button>
        <button
          type="button"
          className={`admin-btn ${tab === 'suggestions' ? 'admin-btn-gold' : 'admin-btn-outline'}`}
          onClick={() => setTab('suggestions')}
        >
          Community Suggestions ({suggestions.filter((s) => s.status === 'PENDING').length} pending)
        </button>
      </div>

      {loading ? (
        <div className="admin-card">
          <p className="muted">Loading awards & nominations…</p>
        </div>
      ) : tab === 'categories' ? (
        <section className="admin-card">
          {categories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28 }}>
              <Award size={32} color="#d8b76a" />
              <p className="muted">
                No categories exist in PostgreSQL yet. Click &ldquo;Initialize OTIKON 2026 Edition &
                Categories&rdquo; to seed the 23 official categories.
              </p>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Category</th>
                    <th>Group</th>
                    <th>Type</th>
                    <th>Nominees</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>{cat.sortOrder}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{cat.name}</div>
                        <div className="muted" style={{ fontSize: 11, maxWidth: 320 }}>
                          {cat.description || 'No description'}
                        </div>
                        {cat.eligibilityRequirements && (
                          <div style={{ fontSize: 11, color: '#d8b76a', marginTop: 2 }}>
                            Rule: {cat.eligibilityRequirements}
                          </div>
                        )}
                      </td>
                      <td>{cat.groupName}</td>
                      <td>
                        <span className="status-pill">{cat.nomineeType}</span>
                      </td>
                      <td>
                        <strong>{cat._count.nominations}</strong> nominees
                      </td>
                      <td>
                        <span className={`status-pill ${cat.active ? 'status-approved' : 'status-rejected'}`}>
                          {cat.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-gold admin-btn-sm"
                            onClick={() => openEligibleCandidates(cat.id)}
                          >
                            <Sparkles size={12} /> Nominate Eligible
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-outline admin-btn-sm"
                            onClick={() => openEditCategory(cat)}
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-outline admin-btn-sm"
                            onClick={() => toggleCategoryActive(cat)}
                          >
                            {cat.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : tab === 'nominations' ? (
        <section className="admin-card">
          <div className="admin-filters-bar">
            <div className="admin-field" style={{ flex: '2 1 220px' }}>
              <label>Search Nominees</label>
              <input
                className="admin-input"
                value={nomSearch}
                onChange={(e) => setNomSearch(e.target.value)}
                placeholder="Nominee or anime title…"
              />
            </div>
            <div className="admin-field" style={{ flex: '1 1 220px' }}>
              <label>Category</label>
              <select
                className="admin-select"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={includeRemoved}
                onChange={(e) => setIncludeRemoved(e.target.checked)}
              />
              Show removed
            </label>
          </div>

          {nominations.length === 0 ? (
            <p className="muted">No nominations match the current filters.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nominee</th>
                    <th>Category</th>
                    <th>Linked Anime</th>
                    <th>Votes</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {nominations.map((nom) => {
                    const img = nom.imageUrl || nom.anime?.coverImageUrl;
                    return (
                      <tr key={nom.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {img ? (
                              <img src={img} alt="" className="admin-thumb" />
                            ) : (
                              <div className="admin-thumb-placeholder">O</div>
                            )}
                            <div>
                              <div style={{ fontWeight: 600 }}>{nom.nomineeLabel}</div>
                              {nom.nomineeSubtitle && (
                                <div className="muted" style={{ fontSize: 11 }}>
                                  {nom.nomineeSubtitle}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{nom.category.name}</td>
                        <td className="muted">
                          {nom.anime ? nom.anime.titleEnglish || nom.anime.titleRomaji : 'Custom'}
                        </td>
                        <td>{nom._count.votes}</td>
                        <td>
                          <span className={`status-pill ${nom.removedAt ? 'status-rejected' : 'status-approved'}`}>
                            {nom.removedAt ? 'Removed' : 'Active'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="admin-btn admin-btn-outline admin-btn-sm"
                              onClick={() => {
                                setEditingNom(nom);
                                setNomForm({
                                  categoryId: nom.categoryId,
                                  animeId: nom.animeId || '',
                                  nomineeLabel: nom.nomineeLabel,
                                  nomineeSubtitle: nom.nomineeSubtitle || '',
                                  imageUrl: nom.imageUrl || '',
                                  description: nom.description || '',
                                  reason: nom.reason || '',
                                  sourceName: nom.sourceName || '',
                                  sourceUrl: nom.sourceUrl || '',
                                  verificationStatus: nom.verificationStatus || 'UNVERIFIED',
                                });
                                setNomModalOpen(true);
                              }}
                              title="Edit nomination"
                            >
                              <Edit3 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className={`admin-btn admin-btn-sm ${
                                nom.verificationStatus === 'VERIFIED' ? 'admin-btn-success' : 'admin-btn-outline'
                              }`}
                              onClick={() => toggleVerifyNomination(nom)}
                            >
                              {nom.verificationStatus === 'VERIFIED' ? 'Verified ✓' : 'Verify'}
                            </button>
                            {!nom.removedAt && (
                              <button
                                type="button"
                                className="admin-btn admin-btn-danger admin-btn-sm"
                                onClick={() => removeNomination(nom.id)}
                              >
                                <Trash2 size={12} /> Remove
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="admin-card">
          {suggestions.length === 0 ? (
            <p className="muted">No community nomination suggestions submitted yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Suggested Nominee</th>
                    <th>Category</th>
                    <th>Submitted By</th>
                    <th>Explanation</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {suggestions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {s.anime?.coverImageUrl ? (
                            <img src={s.anime.coverImageUrl} alt="" className="admin-thumb" />
                          ) : (
                            <div className="admin-thumb-placeholder">O</div>
                          )}
                          <strong>{s.nomineeLabel}</strong>
                        </div>
                      </td>
                      <td>{s.category.name}</td>
                      <td>{s.user.username}</td>
                      <td className="muted">{s.explanation || '—'}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            s.status === 'APPROVED'
                              ? 'status-approved'
                              : s.status === 'REJECTED'
                                ? 'status-rejected'
                                : 'status-review'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-success admin-btn-sm"
                            onClick={() => reviewSuggestion(s, 'APPROVED')}
                          >
                            <CheckCircle2 size={12} /> Approve & Nominate
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger admin-btn-sm"
                            onClick={() => reviewSuggestion(s, 'REJECTED')}
                          >
                            <XCircle size={12} /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCatModalOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>{editingCategory ? 'Edit Category' : 'Create Award Category'}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setCatModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={saveCategory} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Edition</label>
                  <select
                    className="admin-select"
                    value={catForm.editionId}
                    onChange={(e) => setCatForm({ ...catForm, editionId: e.target.value })}
                    required
                  >
                    {editions.map((ed) => (
                      <option key={ed.id} value={ed.id}>
                        {ed.name} ({ed.year})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Group</label>
                  <select
                    className="admin-select"
                    value={catForm.groupName}
                    onChange={(e) => setCatForm({ ...catForm, groupName: e.target.value })}
                  >
                    {GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Category Name *</label>
                  <input
                    className="admin-input"
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Slug (lowercase)</label>
                  <input
                    className="admin-input"
                    value={catForm.slug}
                    onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                    placeholder="auto-generated-from-name"
                  />
                </div>
                <div className="admin-field">
                  <label>Nominee Type</label>
                  <select
                    className="admin-select"
                    value={catForm.nomineeType}
                    onChange={(e) => setCatForm({ ...catForm, nomineeType: e.target.value })}
                  >
                    {NOMINEE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Sort Order</label>
                  <input
                    type="number"
                    className="admin-input"
                    value={catForm.sortOrder}
                    onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
                  />
                </div>
              </div>
              <div className="admin-field">
                <label>Description</label>
                <textarea
                  rows={2}
                  className="admin-textarea"
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Eligibility Requirements</label>
                <textarea
                  rows={2}
                  className="admin-textarea"
                  value={catForm.eligibilityRequirements}
                  onChange={(e) =>
                    setCatForm({ ...catForm, eligibilityRequirements: e.target.value })
                  }
                />
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={catForm.active}
                  onChange={(e) => setCatForm({ ...catForm, active: e.target.checked })}
                />
                Category Active
              </label>
              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setCatModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-gold">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edition Modal */}
      {editionModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setEditionModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>Configure Award Edition</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setEditionModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={saveEdition} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Year</label>
                  <input
                    type="number"
                    className="admin-input"
                    required
                    value={editionForm.year}
                    onChange={(e) => setEditionForm({ ...editionForm, year: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Edition Name</label>
                  <input
                    className="admin-input"
                    required
                    value={editionForm.name}
                    onChange={(e) => setEditionForm({ ...editionForm, name: e.target.value })}
                  />
                </div>
                <div className="admin-field">
                  <label>Eligibility Start</label>
                  <input
                    type="date"
                    className="admin-input"
                    required
                    value={editionForm.eligibilityStart}
                    onChange={(e) =>
                      setEditionForm({ ...editionForm, eligibilityStart: e.target.value })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Eligibility End</label>
                  <input
                    type="date"
                    className="admin-input"
                    required
                    value={editionForm.eligibilityEnd}
                    onChange={(e) =>
                      setEditionForm({ ...editionForm, eligibilityEnd: e.target.value })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Voting Opens At</label>
                  <input
                    type="date"
                    className="admin-input"
                    value={editionForm.votingOpensAt}
                    onChange={(e) =>
                      setEditionForm({ ...editionForm, votingOpensAt: e.target.value })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Voting Closes At</label>
                  <input
                    type="date"
                    className="admin-input"
                    required
                    value={editionForm.votingClosesAt}
                    onChange={(e) =>
                      setEditionForm({ ...editionForm, votingClosesAt: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setEditionModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-gold">
                  Save Edition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Nomination Modal */}
      {nomModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setNomModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>{editingNom ? 'Edit & Verify Nomination' : 'Add Nomination'}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setNomModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={saveNominationModal}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Category *</label>
                  <select
                    className="admin-select"
                    required
                    value={nomForm.categoryId}
                    onChange={(e) => setNomForm({ ...nomForm, categoryId: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.nomineeType})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Verification Status</label>
                  <select
                    className="admin-select"
                    value={nomForm.verificationStatus}
                    onChange={(e) => setNomForm({ ...nomForm, verificationStatus: e.target.value })}
                  >
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="UNVERIFIED">UNVERIFIED</option>
                    <option value="NEEDS_CORRECTION">NEEDS_CORRECTION</option>
                  </select>
                </div>
              </div>
              <div className="admin-field">
                <label>Nominee Label *</label>
                <input
                  className="admin-input"
                  required
                  value={nomForm.nomineeLabel}
                  onChange={(e) => setNomForm({ ...nomForm, nomineeLabel: e.target.value })}
                  placeholder="Title, character, song, or studio name"
                />
              </div>
              <div className="admin-field">
                <label>Subtitle / Anime Context</label>
                <input
                  className="admin-input"
                  value={nomForm.nomineeSubtitle}
                  onChange={(e) => setNomForm({ ...nomForm, nomineeSubtitle: e.target.value })}
                  placeholder="Anime title · Role / Episode / Artist"
                />
              </div>
              <div className="admin-field">
                <label>Short Description</label>
                <textarea
                  rows={2}
                  className="admin-textarea"
                  value={nomForm.description}
                  onChange={(e) => setNomForm({ ...nomForm, description: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Reason for Nomination</label>
                <textarea
                  rows={2}
                  className="admin-textarea"
                  value={nomForm.reason}
                  onChange={(e) => setNomForm({ ...nomForm, reason: e.target.value })}
                />
              </div>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Source Name</label>
                  <input
                    className="admin-input"
                    value={nomForm.sourceName}
                    onChange={(e) => setNomForm({ ...nomForm, sourceName: e.target.value })}
                    placeholder="AniList / MyAnimeList / Official Site"
                  />
                </div>
                <div className="admin-field">
                  <label>Source URL</label>
                  <input
                    className="admin-input"
                    value={nomForm.sourceUrl}
                    onChange={(e) => setNomForm({ ...nomForm, sourceUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>
              <div className="admin-field">
                <label>Nominee Image URL (or upload)</label>
                <input
                  className="admin-input"
                  value={nomForm.imageUrl}
                  onChange={(e) => setNomForm({ ...nomForm, imageUrl: e.target.value })}
                  placeholder="https://... or /uploads/..."
                />
                <label
                  className="admin-btn admin-btn-outline admin-btn-sm"
                  style={{ width: 'fit-content', marginTop: 4 }}
                >
                  <Upload size={12} /> {uploadingImage ? 'Uploading…' : 'Upload Nominee Image'}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleNominationImageUpload(f);
                    }}
                  />
                </label>
              </div>
              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setNomModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-gold">
                  {editingNom ? 'Save Nomination' : 'Add Nomination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Nominate ALL Eligible Candidates Modal */}
      {eligibleModalCatId && (
        <div className="admin-modal-backdrop" onClick={() => setEligibleModalCatId('')}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>All Eligible Candidates ({eligibleCandidates.length})</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setEligibleModalCatId('')}
              >
                <X size={16} />
              </button>
            </div>
            <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
              Showing every eligible (APPROVED) anime matching this category—with no arbitrary 4–5
              nominee limit. Cover artwork is automatically attached to each nomination.
            </p>

            {loadingCandidates ? (
              <p className="muted">Scanning eligible anime…</p>
            ) : eligibleCandidates.length === 0 ? (
              <p className="muted">
                No APPROVED anime found yet. Approve eligible anime in Eligibility Review first.
              </p>
            ) : (
              <>
                <div className="admin-actions-row" style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-gold"
                    onClick={() => nominateSelectedEligible(true)}
                  >
                    <Sparkles size={14} /> Nominate ALL Eligible ({eligibleCandidates.filter((c) => !c.alreadyNominated).length} new)
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-outline"
                    disabled={selectedEligibleIds.length === 0}
                    onClick={() => nominateSelectedEligible(false)}
                  >
                    Nominate Selected ({selectedEligibleIds.length})
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '52vh', overflowY: 'auto' }}>
                  {eligibleCandidates.map((c) => (
                    <label
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid #28262b',
                        background: '#0d0d12',
                        cursor: c.alreadyNominated ? 'default' : 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        disabled={c.alreadyNominated}
                        checked={c.alreadyNominated || selectedEligibleIds.includes(c.id)}
                        onChange={() =>
                          setSelectedEligibleIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((x) => x !== c.id)
                              : [...prev, c.id]
                          )
                        }
                      />
                      {c.coverImageUrl ? (
                        <img src={c.coverImageUrl} alt="" className="admin-thumb" />
                      ) : (
                        <div className="admin-thumb-placeholder">O</div>
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{c.displayTitle}</div>
                        <div className="muted" style={{ fontSize: 11 }}>
                          {c.format || 'Anime'} · {c.releaseSeason || ''} {c.releaseYear || ''} · ★{' '}
                          {c.averageScore ?? 'N/A'}%
                        </div>
                      </div>
                      {c.alreadyNominated && (
                        <span className="status-pill status-approved">Already Nominated</span>
                      )}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

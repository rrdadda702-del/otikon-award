'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';

type Category = { id: string; name: string; groupName: string; nomineeType: string };
type SearchCandidate = { id: string; label: string; subtitle?: string; imageUrl?: string | null };
type Suggestion = {
  id: string;
  nomineeLabel: string;
  explanation: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
  category: { name: string; groupName: string };
};

export default function SuggestionsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<SearchCandidate | null>(null);
  const [explanation, setExplanation] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [user, setUser] = useState<{ authenticated: boolean; emailVerified?: boolean } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadInitial() {
    const [catRes, sessRes] = await Promise.all([
      fetch('/api/v1/awards/2026/categories'),
      fetch('/api/v1/auth/session'),
    ]);
    const catData = await catRes.json();
    const sessData = await sessRes.json();
    setCategories(catData.categories || []);
    if (catData.categories?.[0] && !categoryId) setCategoryId(catData.categories[0].id);
    setUser(sessData.authenticated ? { authenticated: true, emailVerified: sessData.user.emailVerified } : { authenticated: false });

    if (sessData.authenticated) {
      const mine = await fetch('/api/v1/suggestions/mine').then((r) => r.json());
      setSuggestions(mine.suggestions || []);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  const currentCat = categories.find((c) => c.id === categoryId);

  useEffect(() => {
    if (!currentCat) return;
    const type = currentCat.nomineeType;
    const q = searchQuery.trim();
    let url = `/api/v1/anime?limit=12&q=${encodeURIComponent(q)}`;
    if (type === 'CHARACTER') url = `/api/v1/characters?limit=12&q=${encodeURIComponent(q)}`;
    else if (type === 'MUSIC') url = `/api/v1/music?limit=12&q=${encodeURIComponent(q)}`;
    else if (type === 'STUDIO') url = `/api/v1/studios?limit=12&q=${encodeURIComponent(q)}`;
    else if (type === 'PERSON') url = `/api/v1/voice-actors?limit=12&q=${encodeURIComponent(q)}`;

    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        const mapped: SearchCandidate[] = (d.items || []).map((item: any) => {
          if (type === 'ANIME') {
            return {
              id: item.id,
              label: item.titleEnglish || item.titleRomaji,
              subtitle: `${item.format || 'Anime'} · ${item.releaseSeason || ''} ${item.releaseYear || 2026}`,
              imageUrl: item.coverImageUrl,
            };
          }
          if (type === 'CHARACTER') {
            return {
              id: item.id,
              label: item.name,
              subtitle: item.anime?.[0]?.anime?.titleEnglish || item.anime?.[0]?.anime?.titleRomaji || 'Character',
              imageUrl: item.imageUrl,
            };
          }
          if (type === 'MUSIC') {
            return {
              id: item.id,
              label: item.title,
              subtitle: item.artist || item.anime?.titleEnglish || item.trackType,
              imageUrl: item.coverImageUrl || item.anime?.coverImageUrl,
            };
          }
          if (type === 'STUDIO') {
            return {
              id: item.id,
              label: item.name,
              subtitle: `${item._count?.anime || 0} works`,
              imageUrl: item.anime?.[0]?.anime?.coverImageUrl || item.imageUrl,
            };
          }
          return {
            id: item.id,
            label: item.name,
            subtitle: item.language || 'Voice Actor',
            imageUrl: item.imageUrl,
          };
        });
        setCandidates(mapped);
      })
      .catch(() => {});
  }, [currentCat?.id, searchQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate || !categoryId) return;
    setSubmitting(true);
    setMessage('');
    setError('');

    const res = await fetch('/api/v1/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        nomineeId: selectedCandidate.id,
        explanation,
      }),
    });
    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || 'Unable to submit suggestion.');
      return;
    }

    setMessage(`Submitted "${selectedCandidate.label}" for administrator review.`);
    setSelectedCandidate(null);
    setExplanation('');
    const mine = await fetch('/api/v1/suggestions/mine').then((r) => r.json());
    setSuggestions(mine.suggestions || []);
  }

  async function withdrawSuggestion(id: string) {
    const res = await fetch(`/api/v1/suggestions/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSuggestions((s) => s.filter((item) => item.id !== id));
    }
  }

  return (
    <section className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          COMMUNITY NOMINATION PORTAL
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-3">
          Suggest <em className="text-[#d8b76a] italic font-medium">nominees</em>
        </h1>
        <p className="text-sm text-[#a19da0] max-w-2xl">
          Propose deserving 2026 anime, characters, voice actors, music tracks, or studios. All suggestions are reviewed by
          administrators before becoming official ballot nominations.
        </p>
      </div>

      {!user?.authenticated ? (
        <Card className="p-6 space-y-3">
          <p className="text-sm text-[#d4cfc8]">You must be logged in with a verified email to suggest nominees.</p>
          <div className="flex gap-3">
            <Link href="/login" className="px-4 py-2 bg-[#d8b76a] text-[#17130c] text-xs font-semibold rounded-sm">
              Login
            </Link>
            <Link href="/register" className="px-4 py-2 border border-white/20 text-xs rounded-sm">
              Register
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <Card className="lg:col-span-7 p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold">Submit a suggestion</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Award Category</label>
                <Select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setSelectedCandidate(null);
                  }}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.nomineeType})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">
                  Search {currentCat?.nomineeType || 'Nominee'}
                </label>
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type to search verified database records..."
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {candidates.map((cand) => {
                  const selected = selectedCandidate?.id === cand.id;
                  return (
                    <button
                      type="button"
                      key={cand.id}
                      onClick={() => setSelectedCandidate(cand)}
                      className={`text-left p-2 rounded-sm border transition-colors cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? 'border-[#d8b76a] bg-[#d8b76a]/15'
                          : 'border-white/10 bg-[#0b0b10] hover:border-white/30'
                      }`}
                    >
                      <div className="w-10 h-12 bg-[#1a1920] rounded-sm overflow-hidden shrink-0">
                        {cand.imageUrl && <img src={cand.imageUrl} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold line-clamp-2">{cand.label}</div>
                        {cand.subtitle && <div className="text-[9px] text-[#8f8a8e] line-clamp-1">{cand.subtitle}</div>}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">
                  Optional Explanation
                </label>
                <Textarea
                  rows={3}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Why does this nominee deserve recognition in 2026?"
                />
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
              {message && <p className="text-xs text-emerald-400">{message}</p>}

              <Button type="submit" disabled={!selectedCandidate || submitting}>
                {submitting ? 'Submitting...' : 'Submit Suggestion for Review'}
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-5 p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold">Your Suggestions ({suggestions.length})</h2>
            {suggestions.length === 0 ? (
              <p className="text-xs text-[#8f8a8e]">You haven&apos;t submitted any suggestions yet.</p>
            ) : (
              <div className="space-y-3">
                {suggestions.map((s) => (
                  <div key={s.id} className="p-3 bg-[#0b0b10] border border-white/10 rounded-sm space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold">{s.nomineeLabel}</div>
                        <div className="text-[10px] text-[#a19da0]">{s.category.name}</div>
                      </div>
                      <Badge tone={s.status === 'APPROVED' ? 'green' : s.status === 'REJECTED' ? 'red' : 'amber'}>
                        {s.status}
                      </Badge>
                    </div>
                    {s.explanation && <p className="text-[11px] text-[#b5afa8]">{s.explanation}</p>}
                    {s.reviewNote && <p className="text-[11px] text-[#d8b76a]">Review note: {s.reviewNote}</p>}
                    {s.status === 'PENDING' && (
                      <button
                        onClick={() => withdrawSuggestion(s.id)}
                        className="text-[10px] text-red-300 hover:underline cursor-pointer"
                      >
                        Withdraw pending suggestion
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}

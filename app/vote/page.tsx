'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Search } from 'lucide-react';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { NomineeArtwork, NomineeMetaDetails, type NomineeMetadata } from '@/components/NomineeMedia';
import { CATEGORY_GROUPS } from '@/lib/constants';
import { formatISTDate } from '@/lib/utils';

type Nomination = {
  id: string;
  nomineeLabel: string;
  nomineeSubtitle: string | null;
  imageUrl: string | null;
  description?: string | null;
  sourceName?: string | null;
  verificationStatus?: string | null;
  metadata?: NomineeMetadata | null;
};

type CategoryDetail = {
  id: string;
  slug: string;
  name: string;
  groupName: string;
  nomineeType: string;
  description: string | null;
  nominations: Nomination[];
};

type MyVote = {
  id: string;
  categoryId: string;
  nominationId: string;
  nomination: { nomineeLabel: string };
};

export default function VotePage() {
  const [categories, setCategories] = useState<{ id: string; slug: string; name: string; groupName: string; nomineeType: string; _count: { nominations: number } }[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<CategoryDetail | null>(null);
  const [eligibility, setEligibility] = useState<{
    canVote: boolean;
    reason: string | null;
    authenticated: boolean;
    emailVerified: boolean;
    votingWindow: { isOpen: boolean; closesAt: string };
  } | null>(null);
  const [myVotes, setMyVotes] = useState<MyVote[]>([]);
  const [groupFilter, setGroupFilter] = useState<string>('');
  const [catSearch, setCatSearch] = useState('');
  const [nomSearch, setNomSearch] = useState('');
  const [nomPage, setNomPage] = useState(1);
  const [showAllNominees, setShowAllNominees] = useState(false);
  const [writeInName, setWriteInName] = useState('');
  const [writeInReason, setWriteInReason] = useState('');
  const [writeInBusy, setWriteInBusy] = useState(false);
  const [writeInMsg, setWriteInMsg] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function refreshVotingState() {
    const [eligRes, catsRes] = await Promise.all([
      fetch('/api/v1/votes/eligibility'),
      fetch('/api/v1/awards/2026/categories'),
    ]);
    const eligData = await eligRes.json();
    const catsData = await catsRes.json();
    setEligibility(eligData);
    const list = catsData.categories || [];
    setCategories(list);

    const urlSlug = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('category') : null;
    if (urlSlug && list.some((c: any) => c.slug === urlSlug)) {
      setSelectedSlug(urlSlug);
    } else if (list[0] && !selectedSlug) {
      setSelectedSlug(list[0].slug);
    }

    if (eligData.authenticated) {
      const votesData = await fetch('/api/v1/votes/my-votes').then((r) => r.json());
      setMyVotes(votesData.votes || []);
    }
  }

  useEffect(() => {
    refreshVotingState();
  }, []);

  useEffect(() => {
    if (!selectedSlug) return;
    setNomSearch('');
    setNomPage(1);
    setShowAllNominees(false);
    setWriteInMsg('');
    fetch(`/api/v1/awards/2026/categories/${selectedSlug}`)
      .then((r) => r.json())
      .then((d) => setActiveCategory(d.category || null));
  }, [selectedSlug]);

  const filteredNominations = useMemo(() => {
    const list = activeCategory?.nominations || [];
    const q = nomSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (n) =>
        n.nomineeLabel.toLowerCase().includes(q) ||
        (n.nomineeSubtitle || '').toLowerCase().includes(q)
    );
  }, [activeCategory, nomSearch]);

  const PAGE_SIZE = 24;
  const totalPages = Math.max(1, Math.ceil(filteredNominations.length / PAGE_SIZE));
  const displayedNominations = useMemo(() => {
    if (showAllNominees || filteredNominations.length <= PAGE_SIZE) return filteredNominations;
    const start = (nomPage - 1) * PAGE_SIZE;
    return filteredNominations.slice(start, start + PAGE_SIZE);
  }, [filteredNominations, showAllNominees, nomPage]);

  const isEnglishVaCategory =
    activeCategory?.slug === 'best-english-voice-actor' ||
    activeCategory?.slug === 'best-english-voice-actress';

  async function submitWriteIn(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCategory || !writeInName.trim()) return;
    setWriteInBusy(true);
    setWriteInMsg('');
    setError('');
    const res = await fetch('/api/v1/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: activeCategory.id,
        writeInName: writeInName.trim(),
        explanation: writeInReason.trim() || undefined,
      }),
    });
    const data = await res.json();
    setWriteInBusy(false);
    if (!res.ok) {
      setError(data.error || 'Could not submit write-in candidate.');
      return;
    }
    setWriteInName('');
    setWriteInReason('');
    setWriteInMsg('Write-in English voice cast candidate submitted for admin review.');
  }

  const voteByCatId = useMemo(() => {
    const map = new Map<string, MyVote>();
    for (const v of myVotes) map.set(v.categoryId, v);
    return map;
  }, [myVotes]);

  const visibleCategories = useMemo(() => {
    return categories.filter((c) => {
      if (groupFilter && c.groupName !== groupFilter) return false;
      if (catSearch.trim() && !c.name.toLowerCase().includes(catSearch.toLowerCase())) return false;
      return true;
    });
  }, [categories, groupFilter, catSearch]);

  async function castVote(nominationId: string) {
    if (!activeCategory) return;
    setSavingId(nominationId);
    setFeedback('');
    setError('');

    const existingVote = voteByCatId.get(activeCategory.id);
    const isSame = existingVote?.nominationId === nominationId;

    const res = isSame
      ? await fetch(`/api/v1/votes/${existingVote!.id}`, { method: 'DELETE' })
      : existingVote
        ? await fetch(`/api/v1/votes/${existingVote.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nominationId }),
          })
        : await fetch('/api/v1/votes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ categoryId: activeCategory.id, nominationId }),
          });

    const data = await res.json();
    setSavingId(null);

    if (!res.ok) {
      setError(data.error || 'Unable to update your vote.');
      return;
    }

    const votesData = await fetch('/api/v1/votes/my-votes').then((r) => r.json());
    setMyVotes(votesData.votes || []);
    setFeedback(isSame ? 'Vote removed for this category.' : 'Vote recorded securely.');
  }

  const activeVote = activeCategory ? voteByCatId.get(activeCategory.id) : undefined;

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#28262b] pb-6">
        <div className="space-y-2">
          <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
            100% PUBLIC BALLOT · ZERO JURY OVERRIDE
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold">
            Public <em className="text-[#d8b76a] italic font-medium">voting</em>
          </h1>
          <p className="text-xs sm:text-sm text-[#a19da0] max-w-2xl">
            Vote across {categories.length} official categories. You may change your vote while voting remains open.
            Live vote totals are hidden until official publication after{' '}
            <strong className="text-[#f4f0e8]">
              {eligibility?.votingWindow?.closesAt ? formatISTDate(eligibility.votingWindow.closesAt) : 'January 25, 2027, 11:59 PM IST'}
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={eligibility?.votingWindow?.isOpen ? 'green' : 'red'}>
            {eligibility?.votingWindow?.isOpen ? 'Ballot Open' : 'Ballot Closed'}
          </Badge>
          {eligibility?.authenticated && (
            <Badge tone="gold">
              {myVotes.length} / {categories.length} Categories Voted
            </Badge>
          )}
        </div>
      </div>

      {eligibility && !eligibility.canVote && (
        <Card className="p-5 border-[#d8b76a]/40 bg-[#d8b76a]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[#f4f0e8]">
            <Lock className="w-4 h-4 text-[#d8b76a] shrink-0" />
            <span>{eligibility.reason}</span>
          </div>
          {!eligibility.authenticated && (
            <div className="flex gap-2 shrink-0">
              <Link href="/login" className="px-4 py-2 bg-[#d8b76a] text-[#17130c] font-semibold text-xs rounded-sm">
                Login to Vote
              </Link>
              <Link href="/register" className="px-4 py-2 border border-white/20 text-xs rounded-sm">
                Register
              </Link>
            </div>
          )}
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setGroupFilter('')}
          className={`px-3.5 py-2 text-xs rounded-sm border cursor-pointer ${
            groupFilter === '' ? 'bg-[#d8b76a] text-[#17130c] border-[#d8b76a] font-semibold' : 'border-white/15 text-[#c5c0ba]'
          }`}
        >
          All Groups ({categories.length})
        </button>
        {Object.entries(CATEGORY_GROUPS).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setGroupFilter(key)}
            className={`px-3.5 py-2 text-xs rounded-sm border cursor-pointer ${
              groupFilter === key ? 'bg-[#d8b76a] text-[#17130c] border-[#d8b76a] font-semibold' : 'border-white/15 text-[#c5c0ba]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-4 p-4 space-y-3 lg:sticky lg:top-24">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8f8a8e] absolute left-3 top-3" />
            <Input
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Filter categories..."
              className="pl-9 py-2 text-xs"
            />
          </div>
          <div className="max-h-[540px] overflow-y-auto space-y-1 pr-1">
            {visibleCategories.map((c) => {
              const voted = voteByCatId.has(c.id);
              const selected = c.slug === selectedSlug;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedSlug(c.slug);
                    setFeedback('');
                    setError('');
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-sm text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selected ? 'bg-[#d8b76a]/15 border border-[#d8b76a]/50 text-[#f4f0e8]' : 'hover:bg-white/5 text-[#c5c0ba]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{c.name}</div>
                    <div className="text-[10px] text-[#8f8a8e]">{c._count.nominations} nominees</div>
                  </div>
                  {voted && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </Card>

        <div className="lg:col-span-8 space-y-5">
          {activeCategory ? (
            <>
              <Card className="p-6 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="gold">{CATEGORY_GROUPS[activeCategory.groupName] || activeCategory.groupName}</Badge>
                  <Badge>{activeCategory.nominations.length} Official Nominees</Badge>
                </div>
                <h2 className="font-display text-3xl font-semibold pt-1">{activeCategory.name}</h2>
                {activeCategory.description && <p className="text-xs text-[#a19da0]">{activeCategory.description}</p>}
                {activeVote && (
                  <p className="text-xs text-emerald-400 pt-1">
                    Active vote: <strong>{activeVote.nomination.nomineeLabel}</strong> (click another nominee to switch, or
                    click again to remove)
                  </p>
                )}
                {feedback && <p className="text-xs text-emerald-400">{feedback}</p>}
                {error && <p className="text-xs text-red-400">{error}</p>}

                {activeCategory.nominations.length > 16 && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-[#8f8a8e] absolute left-3 top-2.5" />
                      <Input
                        value={nomSearch}
                        onChange={(e) => {
                          setNomSearch(e.target.value);
                          setNomPage(1);
                        }}
                        placeholder={`Search ${activeCategory.nominations.length} nominees in ${activeCategory.name}...`}
                        className="pl-9 py-1.5 text-xs"
                      />
                    </div>
                    {filteredNominations.length > PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setShowAllNominees((v) => !v)}
                        className="px-3 py-1.5 text-xs border border-[#d8b76a]/40 text-[#d8b76a] rounded-sm hover:bg-[#d8b76a]/10 cursor-pointer"
                      >
                        {showAllNominees ? `Paginate (${PAGE_SIZE}/page)` : `Show all ${filteredNominations.length}`}
                      </button>
                    )}
                  </div>
                )}
              </Card>

              {isEnglishVaCategory && (
                <Card className="p-5 space-y-3 border-[#d8b76a]/30 bg-[#131218]">
                  <div>
                    <h3 className="text-sm font-semibold text-[#d8b76a]">
                      Write-In English Dub Nominee ({activeCategory.name})
                    </h3>
                    <p className="text-xs text-[#a19da0] mt-0.5">
                      Can&apos;t find a 2026 English dub performance? Submit a write-in candidate (Performer Name — Character &amp; Anime) for administrator verification.
                    </p>
                  </div>
                  <form onSubmit={submitWriteIn} className="grid sm:grid-cols-3 gap-2.5">
                    <Input
                      value={writeInName}
                      onChange={(e) => setWriteInName(e.target.value)}
                      placeholder="Performer name (e.g. Suzie Yeung)"
                      className="text-xs py-2"
                      required
                    />
                    <Input
                      value={writeInReason}
                      onChange={(e) => setWriteInReason(e.target.value)}
                      placeholder="Character & 2026 anime role (optional)"
                      className="text-xs py-2"
                    />
                    <Button type="submit" size="sm" disabled={!eligibility?.canVote || writeInBusy}>
                      {writeInBusy ? 'Submitting...' : 'Submit Write-In'}
                    </Button>
                  </form>
                  {writeInMsg && <p className="text-xs text-emerald-400">{writeInMsg}</p>}
                </Card>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {displayedNominations.map((nom) => {
                  const isVoted = activeVote?.nominationId === nom.id;
                  const meta = (nom.metadata || null) as NomineeMetadata | null;
                  return (
                    <Card
                      key={nom.id}
                      className={`overflow-hidden flex flex-col justify-between transition-all ${
                        isVoted ? 'border-[#d8b76a] ring-1 ring-[#d8b76a]/60 bg-[#17140d]' : 'hover:border-white/30'
                      }`}
                    >
                      <div>
                        <NomineeArtwork
                          label={nom.nomineeLabel}
                          imageUrl={nom.imageUrl}
                          metadata={meta}
                          badgeText={isVoted ? 'YOUR VOTE' : null}
                        />
                        <div className="p-3 space-y-1">
                          <h3 className="text-xs font-semibold leading-snug line-clamp-2">{nom.nomineeLabel}</h3>
                          <NomineeMetaDetails
                            subtitle={nom.nomineeSubtitle}
                            description={nom.description}
                            sourceName={nom.sourceName}
                            verificationStatus={nom.verificationStatus}
                            metadata={meta}
                          />
                        </div>
                      </div>
                      <div className="p-3 pt-0">
                        <Button
                          size="sm"
                          variant={isVoted ? 'outline' : 'primary'}
                          className="w-full"
                          disabled={!eligibility?.canVote || savingId === nom.id}
                          onClick={() => castVote(nom.id)}
                        >
                          {savingId === nom.id ? 'Saving...' : isVoted ? 'Selected ✓' : 'Vote'}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {!showAllNominees && totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#a19da0]">
                  <span>
                    Page {nomPage} of {totalPages} ({filteredNominations.length} matching nominees)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={nomPage <= 1}
                      onClick={() => setNomPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={nomPage >= totalPages}
                      onClick={() => setNomPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Card className="p-12 text-center text-sm text-[#a19da0]">Select a category to view nominees.</Card>
          )}
        </div>
      </div>
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

export default function AdminNominationsPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [nominations, setNominations] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [candidates, setCandidates] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  async function loadCategories() {
    const res = await fetch('/api/v1/awards/2026/categories?all=1');
    const d = await res.json();
    setCategories(d.categories || []);
    if (d.categories?.[0] && !categoryId) setCategoryId(d.categories[0].id);
  }

  async function loadNominations(catId: string) {
    if (!catId) return;
    const res = await fetch(`/api/v1/admin/nominations?categoryId=${catId}`);
    const d = await res.json();
    setNominations(d.nominations || []);
  }

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (categoryId) loadNominations(categoryId);
  }, [categoryId]);

  const activeCat = categories.find((c) => c.id === categoryId);

  useEffect(() => {
    if (!activeCat) return;
    const t = activeCat.nomineeType;
    const url =
      t === 'CHARACTER'
        ? `/api/v1/characters?limit=60&q=${encodeURIComponent(searchQ)}`
        : t === 'MUSIC'
          ? `/api/v1/music?limit=60&q=${encodeURIComponent(searchQ)}`
          : t === 'STUDIO'
            ? `/api/v1/studios?limit=60&q=${encodeURIComponent(searchQ)}`
            : t === 'PERSON'
              ? `/api/v1/voice-actors?limit=60&q=${encodeURIComponent(searchQ)}`
              : `/api/v1/anime?limit=100&eligibility=ELIGIBLE&q=${encodeURIComponent(searchQ)}`;
    fetch(url)
      .then((r) => r.json())
      .then((d) => setCandidates(d.items || []));
  }, [activeCat?.id, searchQ]);

  async function nominateAllEligible() {
    if (!categoryId) return;
    const res = await fetch('/api/admin/nominations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryId, nominateAllEligible: true }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(`Added ${d.createdCount} eligible nominations with images (${d.skippedDuplicates} duplicates skipped).`);
      loadNominations(categoryId);
    } else {
      setMsg(d.error || 'Bulk nomination failed.');
    }
  }

  async function addNomination(entityId: string) {
    const res = await fetch('/api/v1/admin/nominations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryId, entityId }),
    });
    if (res.ok) {
      setMsg('Nomination added to ballot.');
      loadNominations(categoryId);
    }
  }

  async function removeNomination(id: string) {
    const reason = prompt('Audit reason for removing this nomination:') || 'Removed by administrator';
    const res = await fetch(`/api/v1/admin/nominations/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      setMsg('Nomination removed with audit log.');
      loadNominations(categoryId);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Official Nominations Manager</h1>
        <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-72">
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c._count?.nominations || 0})
            </option>
          ))}
        </Select>
      </div>
      {msg && <p className="text-xs text-emerald-400">{msg}</p>}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#d8b76a]">Add Official Nominee ({activeCat?.nomineeType})</h2>
          {activeCat?.nomineeType === 'ANIME' && (
            <Button size="sm" onClick={nominateAllEligible}>
              Nominate ALL Eligible ({candidates.length} loaded)
            </Button>
          )}
        </div>
        <Input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search database records to add..." />
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-2 max-h-96 overflow-y-auto">
          {candidates.map((cand) => {
            const thumb = cand.coverImageUrl || cand.imageUrl || cand.anime?.coverImageUrl;
            return (
              <div key={cand.id} className="p-2.5 bg-[#0b0b10] border border-white/10 rounded-sm flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {thumb ? (
                    <img src={thumb} alt="" className="w-8 h-11 object-cover rounded-sm shrink-0" />
                  ) : null}
                  <span className="truncate">{cand.titleEnglish || cand.titleRomaji || cand.name || cand.title}</span>
                </div>
                <Button size="sm" onClick={() => addNomination(cand.id)}>Add</Button>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {nominations.map((n) => (
          <Card key={n.id} className="p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {n.imageUrl && <img src={n.imageUrl} alt="" className="w-10 h-14 object-cover rounded-sm shrink-0" />}
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{n.nomineeLabel}</div>
                <Badge>{n._count?.votes || 0} votes</Badge>
              </div>
            </div>
            <Button size="sm" variant="danger" onClick={() => removeNomination(n.id)}>Remove</Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

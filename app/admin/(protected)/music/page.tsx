'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

export default function AdminMusicPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [trackType, setTrackType] = useState('OPENING');
  const [sourceUrl, setSourceUrl] = useState('');

  async function load() {
    const res = await fetch(`/api/v1/admin/entities?type=music&q=${encodeURIComponent(q)}`);
    const d = await res.json();
    setItems(d.items || []);
  }

  useEffect(() => {
    load();
  }, [q]);

  async function addTrack(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/v1/admin/entities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'music', title, artist, trackType, sourceUrl }),
    });
    if (res.ok) {
      setTitle('');
      setArtist('');
      setSourceUrl('');
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold">Music Database Management</h1>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracks..." className="w-64" />
      </div>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#d8b76a]">Add Verified Music Track</h2>
        <form onSubmit={addTrack} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Song title" />
          <Input value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Artist / Vocalist" />
          <Select value={trackType} onChange={(e) => setTrackType(e.target.value)}>
            <option value="OPENING">OPENING</option>
            <option value="ENDING">ENDING</option>
            <option value="INSERT">INSERT</option>
            <option value="OST">OST</option>
            <option value="BGM">BGM</option>
            <option value="CHARACTER_SONG">CHARACTER_SONG</option>
          </Select>
          <Input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="Official source URL" />
          <Button type="submit">Add Track</Button>
        </form>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((m) => (
          <Card key={m.id} className="p-3.5 space-y-1">
            <Badge tone="gold">{m.trackType}</Badge>
            <div className="text-xs font-semibold">{m.title}</div>
            <div className="text-[11px] text-[#a19da0]">{m.artist || m.composer || 'Credited artist'}</div>
            {m.anime && <div className="text-[10px] text-[#8f8a8e]">{m.anime.titleEnglish || m.anime.titleRomaji}</div>}
          </Card>
        ))}
      </div>
    </div>
  );
}

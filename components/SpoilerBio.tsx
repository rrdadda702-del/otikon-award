'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/primitives';
import { cleanDescription } from '@/lib/utils';

export default function SpoilerBio({ raw, fallback }: { raw?: string | null; fallback: string }) {
  const [reveal, setReveal] = useState(false);
  if (!raw) return <p className="text-sm text-[#a19da0]">{fallback}</p>;

  const hasSpoilerTag = /~!([\s\S]*?)!~/g.test(raw);
  if (!hasSpoilerTag) {
    return <p className="text-sm text-[#d4cfc8] leading-relaxed whitespace-pre-line">{cleanDescription(raw)}</p>;
  }

  const display = reveal
    ? cleanDescription(raw.replace(/~!/g, '').replace(/!~/g, ''))
    : cleanDescription(raw.replace(/~!([\s\S]*?)!~/g, ' [Spoiler Hidden] '));

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#d4cfc8] leading-relaxed whitespace-pre-line">{display}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => setReveal((v) => !v)}>
        {reveal ? 'Hide Spoilers' : 'Reveal Spoiler Details'}
      </Button>
    </div>
  );
}

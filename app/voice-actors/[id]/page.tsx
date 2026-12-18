import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { cleanDescription } from '@/lib/utils';
import { Badge, Card } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export default async function VoiceActorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const va = await prisma.voiceActor.findUnique({
    where: { id },
    include: {
      credits: {
        include: {
          character: { select: { id: true, name: true, imageUrl: true, category: true } },
          anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, releaseYear: true } },
        },
      },
    },
  });

  if (!va) notFound();

  return (
    <section className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <Link href="/characters" className="inline-block text-xs text-[#d8b76a] hover:underline">
        ← Browse Characters &amp; Voice Cast
      </Link>

      <div className="grid md:grid-cols-[240px_1fr] gap-8 items-start">
        <div className="aspect-[3/4] rounded-sm overflow-hidden border border-white/15 bg-[#16151c]">
          {va.imageUrl ? (
            <img src={va.imageUrl} alt={va.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-[#d8b76a] font-serif text-3xl">VA</div>
          )}
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">{va.language} Voice Actor</Badge>
            <Badge>{va.verificationStatus}</Badge>
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold">{va.name}</h1>
            {va.nameJapanese && <p className="text-sm text-[#a19da0] mt-1">{va.nameJapanese}</p>}
          </div>
          <p className="text-sm text-[#d4cfc8] leading-relaxed">
            {cleanDescription(va.biography) || 'Voice acting biography pending curation.'}
          </p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">2026 Performance Credits</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {va.credits.map((c) => (
            <Card key={c.id} className="p-3.5 flex items-center justify-between gap-3">
              <Link href={`/characters/${c.character.id}`} className="flex items-center gap-3 min-w-0">
                {c.character.imageUrl && (
                  <img src={c.character.imageUrl} alt={c.character.name} className="w-11 h-14 object-cover rounded-sm shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate hover:text-[#d8b76a]">{c.character.name}</div>
                  {c.anime && (
                    <div className="text-[10px] text-[#a19da0] truncate">
                      {c.anime.titleEnglish || c.anime.titleRomaji}
                    </div>
                  )}
                </div>
              </Link>
              <Badge>{c.language}</Badge>
            </Card>
          ))}
        </div>
      </section>
    </section>
  );
}

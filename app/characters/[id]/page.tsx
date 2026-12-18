import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Badge, Card } from '@/components/ui/primitives';
import SpoilerBio from '@/components/SpoilerBio';

export const dynamic = 'force-dynamic';

export default async function CharacterDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const character = await prisma.character.findUnique({
    where: { id },
    include: {
      anime: {
        include: {
          anime: {
            select: {
              id: true,
              titleEnglish: true,
              titleRomaji: true,
              coverImageUrl: true,
              releaseSeason: true,
              releaseYear: true,
            },
          },
        },
      },
      voiceActors: {
        include: {
          voiceActor: true,
          anime: { select: { id: true, titleEnglish: true, titleRomaji: true } },
        },
      },
    },
  });

  if (!character) notFound();

  return (
    <section className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <Link href="/characters" className="inline-block text-xs text-[#d8b76a] hover:underline">
        ← Back to Character Catalogue
      </Link>

      <div className="grid md:grid-cols-[240px_1fr] gap-8 items-start">
        <div className="aspect-[3/4] rounded-sm overflow-hidden border border-white/15 bg-[#16151c]">
          {character.imageUrl ? (
            <img src={character.imageUrl} alt={character.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-[#d8b76a] font-serif text-3xl">C</div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">{character.category.replace('_', ' ')}</Badge>
            <Badge>{character.verificationStatus}</Badge>
            {character.awardEligibility && <Badge tone="green">Award Eligible</Badge>}
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold">{character.name}</h1>
            {character.nameJapanese && <p className="text-sm text-[#a19da0] mt-1">{character.nameJapanese}</p>}
            {character.alternativeNames.length > 0 && (
              <p className="text-xs text-[#8f8a8e] mt-1">Also known as: {character.alternativeNames.join(', ')}</p>
            )}
          </div>

          <Card className="p-5 space-y-2">
            <div className="text-[10px] uppercase tracking-widest text-[#d8b76a] font-semibold">
              Character Background (Spoiler-Protected)
            </div>
            <SpoilerBio raw={character.background} fallback="Background details pending curation." />
          </Card>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <h2 className="font-display text-xl font-semibold">Anime Appearances</h2>
          <div className="space-y-3">
            {character.anime.map((ac) => (
              <Link
                key={ac.animeId}
                href={`/anime/${ac.anime.id}`}
                className="flex items-center gap-3 p-2.5 bg-white/5 hover:bg-white/10 rounded-sm"
              >
                {ac.anime.coverImageUrl && (
                  <img src={ac.anime.coverImageUrl} alt="" className="w-10 h-14 object-cover rounded-sm" />
                )}
                <div>
                  <div className="text-xs font-semibold">{ac.anime.titleEnglish || ac.anime.titleRomaji}</div>
                  <div className="text-[10px] text-[#d8b76a]">{ac.role || 'Cast'}</div>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="font-display text-xl font-semibold">Voice Actors</h2>
          {character.voiceActors.length === 0 ? (
            <p className="text-xs text-[#8f8a8e]">No voice actors linked yet.</p>
          ) : (
            <div className="space-y-3">
              {character.voiceActors.map((cva) => (
                <Link
                  key={cva.id}
                  href={`/voice-actors/${cva.voiceActor.id}`}
                  className="flex items-center justify-between gap-3 p-2.5 bg-white/5 hover:bg-white/10 rounded-sm"
                >
                  <div className="flex items-center gap-3">
                    {cva.voiceActor.imageUrl && (
                      <img src={cva.voiceActor.imageUrl} alt={cva.voiceActor.name} className="w-10 h-12 object-cover rounded-sm" />
                    )}
                    <div>
                      <div className="text-xs font-semibold">{cva.voiceActor.name}</div>
                      <div className="text-[10px] text-[#a19da0]">
                        {cva.anime ? cva.anime.titleEnglish || cva.anime.titleRomaji : '2026 Role'}
                      </div>
                    </div>
                  </div>
                  <Badge>{cva.language}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}

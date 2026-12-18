import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Badge } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export default async function StudioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studio = await prisma.studio.findUnique({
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
              format: true,
              releaseSeason: true,
              releaseYear: true,
              averageScore: true,
            },
          },
        },
      },
    },
  });

  if (!studio) notFound();

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-8">
      <Link href="/studios" className="inline-block text-xs text-[#d8b76a] hover:underline">
        ← Back to Studios
      </Link>

      <div className="space-y-3">
        <Badge tone="gold">{studio.isAnimationStudio ? 'Animation Studio' : 'Production Studio'}</Badge>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">{studio.name}</h1>
        {studio.website && (
          <a href={studio.website} target="_blank" rel="noreferrer" className="inline-block text-xs text-[#d8b76a] hover:underline">
            Official Studio Website ↗
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {studio.anime.map((entry) => (
          <Link
            key={entry.animeId}
            href={`/anime/${entry.anime.id}`}
            className="bg-[#111116] border border-white/10 hover:border-[#d8b76a]/50 rounded-sm overflow-hidden"
          >
            <div className="aspect-[3/4] bg-[#18171e]">
              {entry.anime.coverImageUrl && (
                <img
                  src={entry.anime.coverImageUrl}
                  alt={entry.anime.titleEnglish || entry.anime.titleRomaji}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="p-3">
              <div className="text-xs font-semibold line-clamp-2">
                {entry.anime.titleEnglish || entry.anime.titleRomaji}
              </div>
              <div className="text-[10px] text-[#8f8a8e] mt-1">
                {entry.anime.format} · {entry.anime.releaseSeason || ''} {entry.anime.releaseYear || ''}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

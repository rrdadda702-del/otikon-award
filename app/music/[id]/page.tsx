import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Badge, Card } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export default async function MusicDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const track = await prisma.musicTrack.findUnique({
    where: { id },
    include: {
      anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, releaseYear: true } },
      episodeRanges: true,
    },
  });

  if (!track) notFound();
  const cover = track.coverImageUrl || track.anime?.coverImageUrl;

  return (
    <section className="max-w-4xl mx-auto px-6 py-12 space-y-8">
      <Link href="/music" className="inline-block text-xs text-[#d8b76a] hover:underline">
        ← Back to Music Catalogue
      </Link>

      <Card className="p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
        <div className="w-36 aspect-[3/4] bg-[#1a1920] rounded-sm overflow-hidden shrink-0">
          {cover ? <img src={cover} alt={track.title} className="w-full h-full object-cover" /> : null}
        </div>
        <div className="space-y-3 flex-1">
          <Badge tone="gold">{track.trackType}</Badge>
          <h1 className="font-display text-3xl font-semibold">{track.title}</h1>
          {track.titleJapanese && <p className="text-sm text-[#a19da0]">{track.titleJapanese}</p>}

          <dl className="grid grid-cols-2 gap-3 pt-3 text-xs border-t border-white/10">
            <div><dt className="text-[#8f8a8e]">Artist / Vocalist</dt><dd className="font-medium mt-0.5">{track.artist || track.vocalist || '—'}</dd></div>
            <div><dt className="text-[#8f8a8e]">Composer</dt><dd className="font-medium mt-0.5">{track.composer || '—'}</dd></div>
            <div><dt className="text-[#8f8a8e]">Lyricist</dt><dd className="font-medium mt-0.5">{track.lyricist || '—'}</dd></div>
            <div><dt className="text-[#8f8a8e]">Label</dt><dd className="font-medium mt-0.5">{track.musicLabel || '—'}</dd></div>
          </dl>

          {track.anime && (
            <div className="pt-3">
              <Link href={`/anime/${track.anime.id}`} className="text-xs text-[#d8b76a] hover:underline">
                Featured in {track.anime.titleEnglish || track.anime.titleRomaji} →
              </Link>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            {track.officialVideoUrl && (
              <a href={track.officialVideoUrl} target="_blank" rel="noreferrer" className="px-4 py-2 text-xs bg-[#d8b76a] text-[#17130c] font-semibold rounded-sm">
                Official Video ↗
              </a>
            )}
            {track.officialStreamUrl && (
              <a href={track.officialStreamUrl} target="_blank" rel="noreferrer" className="px-4 py-2 text-xs border border-[#d8b76a]/50 text-[#d8b76a] rounded-sm">
                Official Streaming ↗
              </a>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}

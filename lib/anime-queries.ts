import { prisma } from '@/lib/prisma';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findAnimeByIdOrAniList(id: string) {
  const where = UUID_RE.test(id)
    ? { id }
    : /^\d+$/.test(id)
      ? { aniListId: Number(id) }
      : null;
  if (!where) return null;
  return prisma.anime.findUnique({
    where,
    include: {
      eligibility: true,
      alternativeTitles: true,
      genres: true,
      seasons: true,
      studioCredits: { include: { studio: true } },
      staffCredits: { include: { staff: true }, take: 24 },
      characters: {
        include: {
          character: {
            include: {
              voiceActors: { include: { voiceActor: true } },
            },
          },
        },
        take: 24,
      },
      musicTracks: { include: { episodeRanges: true } },
      episodes: { orderBy: { episodeNumber: 'asc' }, take: 50 },
      relationsFrom: {
        include: {
          relatedAnime: {
            select: {
              id: true,
              titleEnglish: true,
              titleRomaji: true,
              coverImageUrl: true,
              format: true,
              releaseYear: true,
            },
          },
        },
      },
    },
  });
}

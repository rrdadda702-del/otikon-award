import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../lib/prisma';

const ANILIST_URL = process.env.ANILIST_GRAPHQL_URL || 'https://graphql.anilist.co';
const CACHE_DIR = path.resolve(process.cwd(), 'scripts', '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'enriched-2026.json');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchAniList(query: string, variables: Record<string, unknown>) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after') || 0);
      const waitMs = Math.max(retryAfter * 1000, 15000);
      console.log(`AniList 429 rate-limit; waiting ${waitMs}ms...`);
      await sleep(waitMs);
      continue;
    }
    if (!res.ok) throw new Error(`AniList ${res.status}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);
    return json.data;
  }
  throw new Error('AniList rate limit exceeded');
}

async function fetchJikan(endpoint: string) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(`https://api.jikan.moe/v4${endpoint}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
      if (res.status === 429) {
        await sleep(1500 * attempt);
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data ?? null;
    } catch {
      await sleep(800);
    }
  }
  return null;
}

function parseMalTheme(raw: string): {
  sequenceNumber: number | null;
  title: string;
  artist: string | null;
} {
  let clean = raw.trim();
  let seq: number | null = null;
  const seqMatch = clean.match(/^#?(\d+):\s*/);
  if (seqMatch) {
    seq = Number(seqMatch[1]);
    clean = clean.slice(seqMatch[0].length);
  }
  // Strip trailing episode range like (eps 1-12)
  clean = clean.replace(/\s*\(eps?[^)]*\)\s*$/i, '').trim();
  // Format: "Title" by Artist
  const quoted = clean.match(/^["“](.+?)["”]\s+by\s+(.+)$/i);
  if (quoted) {
    return { sequenceNumber: seq, title: quoted[1].trim(), artist: quoted[2].trim() };
  }
  const byIdx = clean.lastIndexOf(' by ');
  if (byIdx > 0) {
    return {
      sequenceNumber: seq,
      title: clean.slice(0, byIdx).replace(/^["“]|["”]$/g, '').trim(),
      artist: clean.slice(byIdx + 4).trim(),
    };
  }
  return { sequenceNumber: seq, title: clean.replace(/^["“]|["”]$/g, ''), artist: null };
}

async function main() {
  await fs.mkdir(CACHE_DIR, { recursive: true });

  // 1. Find verified 2026 anime (ELIGIBLE or FINISHED/RELEASING in 2026)
  const targetAnime = await prisma.anime.findMany({
    where: {
      isRecap: false,
      OR: [
        { eligibility: { status: 'ELIGIBLE' } },
        {
          releaseYear: 2026,
          status: { in: ['FINISHED', 'RELEASING'] },
          startDate: { gte: new Date('2026-01-01'), lte: new Date('2026-12-18') },
        },
      ],
    },
    orderBy: [{ popularity: 'desc' }, { averageScore: 'desc' }],
    take: 90,
    include: {
      eligibility: true,
      characters: {
        include: {
          character: {
            include: {
              voiceActors: { include: { voiceActor: true } },
            },
          },
        },
      },
    },
  });

  console.log(`Target 2026 anime selected for enrichment: ${targetAnime.length}`);

  // 2. Fetch character genders + favourites in batches of 50 from AniList
  const charIds = [
    ...new Set(
      targetAnime
        .slice(0, 60)
        .flatMap((a) => a.characters.map((c) => c.character.aniListId))
        .filter((id): id is number => Boolean(id))
    ),
  ];

  const charMeta: Record<
    number,
    { gender: string | null; favourites: number; description: string | null; siteUrl: string | null }
  > = {};

  console.log(`Fetching AniList metadata for ${charIds.length} characters...`);
  for (let i = 0; i < charIds.length; i += 50) {
    const batch = charIds.slice(i, i + 50);
    const data = await fetchAniList(
      `query ($ids: [Int]) {
        Page(page: 1, perPage: 50) {
          characters(id_in: $ids) {
            id
            gender
            favourites
            siteUrl
            description(asHtml: false)
          }
        }
      }`,
      { ids: batch }
    );
    for (const c of data?.Page?.characters || []) {
      charMeta[c.id] = {
        gender: c.gender || null,
        favourites: c.favourites || 0,
        description: c.description ? String(c.description).slice(0, 600) : null,
        siteUrl: c.siteUrl || null,
      };
    }
    await sleep(900);
  }

  // 3. Fetch voice actor genders + siteUrl in batches of 50 from AniList (top 45 anime VAs)
  const vaIds = [
    ...new Set(
      targetAnime
        .slice(0, 45)
        .flatMap((a) =>
          a.characters.flatMap((c) => c.character.voiceActors.map((v) => v.voiceActor.aniListId))
        )
        .filter((id): id is number => Boolean(id))
    ),
  ].slice(0, 500);
  const vaMeta: Record<number, { gender: string | null; favourites: number; siteUrl: string | null }> = {};
  console.log(`Fetching AniList metadata for ${vaIds.length} voice actors...`);
  for (let i = 0; i < vaIds.length; i += 50) {
    const batch = vaIds.slice(i, i + 50);
    const data = await fetchAniList(
      `query ($ids: [Int]) {
        Page(page: 1, perPage: 50) {
          staff(id_in: $ids) {
            id
            gender
            favourites
            siteUrl
          }
        }
      }`,
      { ids: batch }
    );
    for (const s of data?.Page?.staff || []) {
      vaMeta[s.id] = {
        gender: s.gender || null,
        favourites: s.favourites || 0,
        siteUrl: s.siteUrl || null,
      };
    }
    await sleep(900);
  }

  // 4. Fetch AniList streamingEpisodes for top 65 anime
  const aniListIds = targetAnime
    .slice(0, 65)
    .map((a) => a.aniListId)
    .filter((id): id is number => Boolean(id));
  const streamingEpisodesByAniListId: Record<
    number,
    { title: string; thumbnail: string; url: string; site: string }[]
  > = {};

  console.log(`Fetching AniList streamingEpisodes for ${aniListIds.length} anime...`);
  for (let i = 0; i < aniListIds.length; i += 25) {
    const batch = aniListIds.slice(i, i + 25);
    const data = await fetchAniList(
      `query ($ids: [Int]) {
        Page(page: 1, perPage: 25) {
          media(id_in: $ids, type: ANIME) {
            id
            streamingEpisodes { title thumbnail url site }
          }
        }
      }`,
      { ids: batch }
    );
    for (const m of data?.Page?.media || []) {
      streamingEpisodesByAniListId[m.id] = m.streamingEpisodes || [];
    }
    await sleep(350);
  }

  // Save AniList portion immediately so character/VA/streamingEpisodes are cached safely
  await fs.writeFile(
    CACHE_FILE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        charMeta,
        vaMeta,
        streamingEpisodesByAniListId,
        jikanThemesByMalId: {},
        jikanEpisodesByMalId: {},
        jikanEpVideosByMalId: {},
      },
      null,
      2
    ),
    'utf8'
  );

  // 5. Fetch Jikan themes + episodes + episode videos for top 30 anime with malId (abort early if Jikan unreachable)
  const jikanThemesByMalId: Record<number, { openings: string[]; endings: string[] }> = {};
  const jikanEpisodesByMalId: Record<
    number,
    { mal_id: number; title: string; aired: string | null; score: number | null; url: string }[]
  > = {};
  const jikanEpVideosByMalId: Record<
    number,
    { mal_id: number; title: string; episode: string; url: string; images?: { jpg?: { image_url?: string } } }[]
  > = {};

  const topMalAnime = targetAnime.filter((a) => a.malId).slice(0, 30);
  console.log(`Checking Jikan availability and fetching themes/episodes for up to ${topMalAnime.length} anime...`);

  const probe = topMalAnime[0] ? await fetchJikan(`/anime/${topMalAnime[0].malId}/themes`) : null;
  if (!probe) {
    console.log('Jikan API is unreachable/timed out from this environment; continuing with AniList + DB data.');
  } else {
    jikanThemesByMalId[topMalAnime[0].malId!] = {
      openings: probe.openings || [],
      endings: probe.endings || [],
    };
    for (const a of topMalAnime) {
      const malId = a.malId!;
      if (!jikanThemesByMalId[malId]) {
        const themes = await fetchJikan(`/anime/${malId}/themes`);
        if (themes) {
          jikanThemesByMalId[malId] = {
            openings: themes.openings || [],
            endings: themes.endings || [],
          };
        }
        await sleep(420);
      }
      const eps = await fetchJikan(`/anime/${malId}/episodes`);
      if (Array.isArray(eps)) {
        jikanEpisodesByMalId[malId] = eps;
      }
      await sleep(420);

      const epVids = await fetchJikan(`/anime/${malId}/videos/episodes`);
      if (Array.isArray(epVids)) {
        jikanEpVideosByMalId[malId] = epVids;
      }
      await sleep(420);
    }
  }

  // 6. Persist enriched themes (OPENING / ENDING) and Episode titles/thumbnails into PostgreSQL
  let themesCreated = 0;
  let episodesUpdated = 0;

  for (const a of targetAnime) {
    const malId = a.malId;
    if (malId && jikanThemesByMalId[malId]) {
      const { openings, endings } = jikanThemesByMalId[malId];
      for (const rawOp of openings) {
        const parsed = parseMalTheme(rawOp);
        if (!parsed.title) continue;
        const exists = await prisma.musicTrack.findFirst({
          where: { animeId: a.id, trackType: 'OPENING', title: parsed.title },
        });
        if (!exists) {
          await prisma.musicTrack.create({
            data: {
              animeId: a.id,
              title: parsed.title,
              artist: parsed.artist,
              vocalist: parsed.artist,
              trackType: 'OPENING',
              sequenceNumber: parsed.sequenceNumber,
              coverImageUrl: a.coverImageUrl,
              sourceUrl: `https://myanimelist.net/anime/${malId}`,
              verificationStatus: 'VERIFIED',
            },
          });
          themesCreated++;
        }
      }
      for (const rawEd of endings) {
        const parsed = parseMalTheme(rawEd);
        if (!parsed.title) continue;
        const exists = await prisma.musicTrack.findFirst({
          where: { animeId: a.id, trackType: 'ENDING', title: parsed.title },
        });
        if (!exists) {
          await prisma.musicTrack.create({
            data: {
              animeId: a.id,
              title: parsed.title,
              artist: parsed.artist,
              vocalist: parsed.artist,
              trackType: 'ENDING',
              sequenceNumber: parsed.sequenceNumber,
              coverImageUrl: a.coverImageUrl,
              sourceUrl: `https://myanimelist.net/anime/${malId}`,
              verificationStatus: 'VERIFIED',
            },
          });
          themesCreated++;
        }
      }
    }

    // Episode thumbnails & official titles
    const streamEps = a.aniListId ? streamingEpisodesByAniListId[a.aniListId] || [] : [];
    const jikanEps = malId ? jikanEpisodesByMalId[malId] || [] : [];
    const jikanVids = malId ? jikanEpVideosByMalId[malId] || [] : [];

    const maxEpNums = new Set<number>([
      ...jikanEps.map((e) => e.mal_id),
      ...jikanVids.map((v) => v.mal_id),
    ]);

    for (const epNum of maxEpNums) {
      const je = jikanEps.find((e) => e.mal_id === epNum);
      const jv = jikanVids.find((v) => v.mal_id === epNum);
      const se = streamEps.find((s) => {
        const m = s.title?.match(/Episode\s+(\d+)/i);
        return m && Number(m[1]) === epNum;
      });

      const airedDate = je?.aired ? new Date(je.aired) : null;
      const in2026 =
        airedDate &&
        airedDate >= new Date('2026-01-01T00:00:00Z') &&
        airedDate <= new Date('2026-12-18T23:59:59Z');

      const thumb = se?.thumbnail || jv?.images?.jpg?.image_url || null;
      const title = je?.title || se?.title || null;

      const existingEp = await prisma.episode.findUnique({
        where: { animeId_episodeNumber: { animeId: a.id, episodeNumber: epNum } },
      });

      if (existingEp) {
        await prisma.episode.update({
          where: { id: existingEp.id },
          data: {
            ...(title && (!existingEp.title || /^Episode \d+$/.test(existingEp.title)) ? { title } : {}),
            ...(airedDate && !existingEp.airDate ? { airDate: airedDate } : {}),
            ...(in2026 !== null ? { is2026Eligible: Boolean(in2026) } : {}),
            ...(thumb && !existingEp.thumbnailUrl ? { thumbnailUrl: thumb } : {}),
          },
        });
        episodesUpdated++;
      } else if (airedDate) {
        await prisma.episode.create({
          data: {
            animeId: a.id,
            episodeNumber: epNum,
            title,
            airDate: airedDate,
            is2026Eligible: Boolean(in2026),
            thumbnailUrl: thumb,
          },
        });
        episodesUpdated++;
      }
    }
  }

  await fs.writeFile(
    CACHE_FILE,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        charMeta,
        vaMeta,
        streamingEpisodesByAniListId,
        jikanThemesByMalId,
        jikanEpisodesByMalId,
        jikanEpVideosByMalId,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log({ themesCreated, episodesUpdated, cacheFile: CACHE_FILE });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

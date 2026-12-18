import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma';
import { aniListGraphQL, type Anime } from '../lib/anilist';
import { persistRichAnimeRecord } from '../lib/importer';
import { getOrCreate2026Edition } from '../lib/auth';
import { RAW_CATEGORIES, SHOW_LEGEND, type RawCategorySpec } from './nominees-source-data';

type JsonNominee = {
  id: string;
  name: string;
  displayName: string;
  show: string;
  showCode: string;
  type: 'ANIME' | 'CHARACTER' | 'PERSON' | 'MUSIC' | 'STUDIO';
  image: string | null;
  needsReview: boolean;
  subtitle?: string | null;
  description?: string | null;
  duo?: {
    character1Name: string;
    character1Image: string | null;
    character2Name: string;
    character2Image: string | null;
    showCoverImage: string | null;
  };
  episodeInfo?: {
    showTitle: string;
    episodeLabel: string;
  };
  // Internal DB linking IDs (preserved for clean DB sync & easy editing)
  animeId?: string | null;
  characterId?: string | null;
  voiceActorId?: string | null;
  staffId?: string | null;
  musicTrackId?: string | null;
  studioId?: string | null;
};

type JsonCategory = {
  id: string;
  slug: string;
  name: string;
  groupName: string;
  nomineeType: string;
  nominees: JsonNominee[];
};

const MEDIA_SEARCH_QUERY = `query ($search: String, $seasonYear: Int) {
  Page(page: 1, perPage: 5) {
    media(type: ANIME, search: $search, seasonYear: $seasonYear, sort: POPULARITY_DESC) {
      id idMal
      title { english romaji native }
      synonyms
      description(asHtml: false)
      format status season seasonYear
      startDate { year month day }
      endDate { year month day }
      episodes duration averageScore popularity isAdult source siteUrl
      genres
      tags { name isMediaSpoiler }
      trailer { id site }
      externalLinks { url site type }
      coverImage { extraLarge large color }
      bannerImage
      studios { edges { isMain node { id name isAnimationStudio siteUrl } } }
      staff(perPage: 15, sort: [RELEVANCE, ID]) {
        edges { role node { id name { full native } image { large } description primaryOccupations } }
      }
      characters(perPage: 25, sort: [ROLE, FAVOURITES_DESC]) {
        edges {
          role
          node { id name { full native alternative } image { large } description gender age favourites }
          voiceActors(sort: [RELEVANCE, ID]) { id name { full native } languageV2 image { large } description }
        }
      }
      relations { edges { relationType node { id idMal title { english romaji } format seasonYear coverImage { large } } } }
      airingSchedule(perPage: 25) { nodes { episode airingAt } }
    }
  }
}`;

const CHAR_SEARCH_QUERY = `query ($search: String) {
  Character(search: $search) {
    id
    name { full native }
    image { large medium }
  }
}`;

async function jikanSearchAnime(query: string): Promise<{ malId: number; title: string; imageUrl: string | null } | null> {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=3`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ mal_id: number; title: string; title_english?: string; images?: { jpg?: { large_image_url?: string; image_url?: string } } }> };
    const hit = json.data?.[0];
    if (!hit) return null;
    return {
      malId: hit.mal_id,
      title: hit.title_english || hit.title,
      imageUrl: hit.images?.jpg?.large_image_url || hit.images?.jpg?.image_url || null,
    };
  } catch {
    return null;
  }
}

async function jikanSearchCharacter(query: string): Promise<{ malId: number; name: string; imageUrl: string | null } | null> {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(query)}&limit=1`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ mal_id: number; name: string; images?: { jpg?: { image_url?: string } } }> };
    const hit = json.data?.[0];
    if (!hit) return null;
    return {
      malId: hit.mal_id,
      name: hit.name,
      imageUrl: hit.images?.jpg?.image_url || null,
    };
  } catch {
    return null;
  }
}

async function jikanSearchPerson(query: string): Promise<{ malId: number; name: string; imageUrl: string | null } | null> {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/people?q=${encodeURIComponent(query)}&limit=1`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ mal_id: number; name: string; images?: { jpg?: { image_url?: string } } }> };
    const hit = json.data?.[0];
    if (!hit) return null;
    return {
      malId: hit.mal_id,
      name: hit.name,
      imageUrl: hit.images?.jpg?.image_url || null,
    };
  } catch {
    return null;
  }
}

const STAFF_SEARCH_QUERY = `query ($search: String) {
  Staff(search: $search) {
    id
    name { full native }
    image { large medium }
    languageV2
  }
}`;

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[’'“”"!?.,:;\-–—()]/g, ' ')
    .replace(/\b(uu|ou)\b/g, (m) => (m === 'uu' ? 'u' : 'o'))
    .replace(/uu/g, 'u')
    .replace(/ou/g, 'o')
    .replace(/\s+/g, ' ')
    .trim();
}

function deterministicUuid(seed: string): string {
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    '8' + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join('-');
}

async function main() {
  const edition = await getOrCreate2026Edition();
  const admin = await prisma.user.findFirst({ where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } } });
  if (!admin) throw new Error('No admin user found');

  // Ensure an import job exists for any missing AniList shows we fetch
  const importJob = await prisma.importJob.create({
    data: {
      source: 'AniList Legend 2026 Sync',
      mode: 'legend_2026_sync',
      requestedPages: Object.keys(SHOW_LEGEND).length,
      pagesScanned: 0,
      sourceTotal: Object.keys(SHOW_LEGEND).length,
      importedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      status: 'RUNNING',
    },
  });

  // 1. Load existing DB anime, characters, voiceActors, staff, studios
  let dbAnime = await prisma.anime.findMany({
    select: {
      id: true,
      aniListId: true,
      titleEnglish: true,
      titleRomaji: true,
      coverImageUrl: true,
      releaseYear: true,
      format: true,
      popularity: true,
    },
  });

  const codeToAnime = new Map<string, (typeof dbAnime)[number]>();
  const unresolvedShows: string[] = [];

  function findBestAnimeMatch(terms: string[]): (typeof dbAnime)[number] | undefined {
    const normTerms = terms.map(normalizeStr).filter(Boolean);
    let best: (typeof dbAnime)[number] | undefined;
    let bestScore = -1;

    for (const a of dbAnime) {
      const titles = [a.titleEnglish || '', a.titleRomaji || ''].map(normalizeStr).filter(Boolean);
      for (const nt of normTerms) {
        for (const t of titles) {
          let score = -1;
          if (t === nt) score = 100;
          else if (t.includes(nt) && nt.length >= 5) score = 70 + (a.releaseYear === 2026 ? 15 : 0);
          else if (nt.includes(t) && t.length >= 6) score = 50 + (a.releaseYear === 2026 ? 15 : 0);
          if (score > 0 && a.releaseYear === 2026) score += 20;
          if (score > bestScore) {
            bestScore = score;
            best = a;
          }
        }
      }
    }
    return bestScore >= 60 ? best : undefined;
  }

  console.log('1. Resolving all Legend show codes against PostgreSQL + AniList...');
  for (const [code, entry] of Object.entries(SHOW_LEGEND)) {
    const terms = [entry.title, ...(entry.searchAliases || [])];
    let match = findBestAnimeMatch(terms);

    if (!match) {
      // Query AniList for missing 2026 show/film
      for (const term of terms) {
        try {
          const isReturning = ['OP', 'DCT'].includes(code);
          const data = await aniListGraphQL<{ Page: { media: Anime[] } }>(MEDIA_SEARCH_QUERY, {
            search: term.replace(/Season \d+|Part \d+|Final Season/gi, '').trim(),
            seasonYear: isReturning ? undefined : 2026,
          });
          let media = data.Page.media?.[0];
          if (!media && !isReturning) {
            const fallback = await aniListGraphQL<{ Page: { media: Anime[] } }>(MEDIA_SEARCH_QUERY, {
              search: term,
              seasonYear: undefined,
            });
            media = fallback.Page.media?.[0];
          }
          if (media) {
            const saved = await persistRichAnimeRecord(media, importJob.id);
            const refreshed = await prisma.anime.findUnique({
              where: { id: saved.animeId },
              select: {
                id: true,
                aniListId: true,
                titleEnglish: true,
                titleRomaji: true,
                coverImageUrl: true,
                releaseYear: true,
                format: true,
                popularity: true,
              },
            });
            if (refreshed) {
              dbAnime.push(refreshed);
              match = refreshed;
              console.log(`  [+] Fetched from AniList [${code}]: ${refreshed.titleEnglish || refreshed.titleRomaji}`);
              break;
            }
          }
        } catch (err) {
          // Continue to next alias
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    if (!match) {
      // Fallback to Jikan API and create curated 2026 record so animeId & image are preserved
      for (const term of terms.slice(0, 2)) {
        const jHit = await jikanSearchAnime(term);
        if (jHit) {
          const existingByMal = await prisma.anime.findFirst({ where: { malId: jHit.malId } });
          if (existingByMal) {
            match = existingByMal;
            break;
          }
          const created = await prisma.anime.create({
            data: {
              malId: jHit.malId,
              titleEnglish: entry.title,
              titleRomaji: jHit.title || entry.title,
              coverImageUrl: jHit.imageUrl,
              releaseYear: 2026,
              releaseSeason: entry.seasonGroup.split(' ')[0]?.toUpperCase() || null,
              verificationStatus: 'NEEDS_REVIEW',
              dataSource: 'Jikan',
              eligibility: { create: { status: 'ELIGIBLE', has2026Premiere: true } },
            },
            select: {
              id: true,
              aniListId: true,
              titleEnglish: true,
              titleRomaji: true,
              coverImageUrl: true,
              releaseYear: true,
              format: true,
              popularity: true,
            },
          });
          dbAnime.push(created);
          match = created;
          console.log(`  [+] Fetched from Jikan [${code}]: ${entry.title}`);
          break;
        }
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    if (match) {
      codeToAnime.set(code, match);
    } else {
      // Create minimal verified-curated placeholder Anime record so animeId is always valid for voting
      const created = await prisma.anime.create({
        data: {
          titleEnglish: entry.title,
          titleRomaji: entry.title,
          releaseYear: 2026,
          verificationStatus: 'NEEDS_REVIEW',
          dataSource: 'Curated 2026 Legend',
          eligibility: { create: { status: 'PROVISIONAL', has2026Premiere: true } },
        },
        select: {
          id: true,
          aniListId: true,
          titleEnglish: true,
          titleRomaji: true,
          coverImageUrl: true,
          releaseYear: true,
          format: true,
          popularity: true,
        },
      });
      dbAnime.push(created);
      codeToAnime.set(code, created);
      unresolvedShows.push(`${code} (${entry.title})`);
      console.log(`  [!] Could not fetch artwork from AniList/Jikan (created local record): ${code} = ${entry.title}`);
    }
  }

  await prisma.importJob.update({
    where: { id: importJob.id },
    data: {
      pagesScanned: Object.keys(SHOW_LEGEND).length,
      importedCount: codeToAnime.size,
      status: 'COMPLETED',
      completedAt: new Date(),
    },
  });

  // Reload characters, voice actors, staff, studios after AniList additions
  const [allChars, allVAs, allStaff, allStudios] = await Promise.all([
    prisma.character.findMany({
      include: { anime: { select: { animeId: true } } },
    }),
    prisma.voiceActor.findMany({ select: { id: true, name: true, language: true, imageUrl: true } }),
    prisma.staff.findMany({ select: { id: true, name: true, imageUrl: true, primaryRole: true } }),
    prisma.studio.findMany({ select: { id: true, name: true, imageUrl: true } }),
  ]);

  const charLookupCache = new Map<string, { id: string; imageUrl: string | null } | null>();
  const staffLookupCache = new Map<string, { id: string; imageUrl: string | null } | null>();
  const missingImagesList: string[] = [];

  async function resolveCharacter(name: string, showCode: string): Promise<{ id: string | null; imageUrl: string | null }> {
    const cleanName = name.replace(/“|”/g, '"').trim();
    const cacheKey = `${showCode}:${normalizeStr(cleanName)}`;
    if (charLookupCache.has(cacheKey)) {
      const c = charLookupCache.get(cacheKey);
      return c || { id: null, imageUrl: null };
    }

    const anime = codeToAnime.get(showCode);
    const norm = normalizeStr(cleanName.split('/')[0]);
    const altNorm = normalizeStr(cleanName);

    // Prefer character linked to that anime first
    let found = allChars.find(
      (c) =>
        anime &&
        c.anime.some((ac) => ac.animeId === anime.id) &&
        (normalizeStr(c.name) === norm ||
          normalizeStr(c.name) === altNorm ||
          normalizeStr(c.name).includes(norm) ||
          norm.includes(normalizeStr(c.name)))
    );

    if (!found) {
      found = allChars.find(
        (c) =>
          normalizeStr(c.name) === norm ||
          normalizeStr(c.name) === altNorm ||
          (norm.length >= 5 && normalizeStr(c.name).includes(norm))
      );
    }

    if (found) {
      const res = { id: found.id, imageUrl: found.imageUrl };
      charLookupCache.set(cacheKey, res);
      return res;
    }

    // Fetch directly from AniList Character search
    try {
      const searchName = cleanName.split('/')[0].replace(/"[^"]*"/g, '').trim();
      const res = await aniListGraphQL<{ Character: { id: number; name: { full: string; native?: string }; image?: { large?: string; medium?: string } } | null }>(
        CHAR_SEARCH_QUERY,
        { search: searchName }
      );
      if (res.Character?.id) {
        const saved = await prisma.character.upsert({
          where: { aniListId: res.Character.id },
          create: {
            aniListId: res.Character.id,
            name: res.Character.name.full,
            nameJapanese: res.Character.name.native || null,
            imageUrl: res.Character.image?.large || res.Character.image?.medium || null,
            dataSource: 'AniList',
          },
          update: {
            imageUrl: res.Character.image?.large || res.Character.image?.medium || undefined,
          },
        });
        if (anime) {
          await prisma.animeCharacter.upsert({
            where: { animeId_characterId: { animeId: anime.id, characterId: saved.id } },
            create: { animeId: anime.id, characterId: saved.id, role: 'SUPPORTING' },
            update: {},
          });
        }
        allChars.push({ ...saved, anime: anime ? [{ animeId: anime.id }] : [] });
        const out = { id: saved.id, imageUrl: saved.imageUrl };
        charLookupCache.set(cacheKey, out);
        return out;
      }
      await new Promise((r) => setTimeout(r, 180));
    } catch {
      // Ignore network fallback failure
    }

    // Jikan Character fallback
    try {
      const searchName = cleanName.split('/')[0].replace(/"[^"]*"/g, '').trim();
      const jChar = await jikanSearchCharacter(searchName);
      if (jChar) {
        const existingMal = await prisma.character.findFirst({ where: { malId: jChar.malId } });
        const saved =
          existingMal ||
          (await prisma.character.create({
            data: {
              malId: jChar.malId,
              name: cleanName,
              imageUrl: jChar.imageUrl,
              dataSource: 'Jikan',
            },
          }));
        if (anime) {
          await prisma.animeCharacter.upsert({
            where: { animeId_characterId: { animeId: anime.id, characterId: saved.id } },
            create: { animeId: anime.id, characterId: saved.id, role: 'SUPPORTING' },
            update: {},
          });
        }
        allChars.push({ ...saved, anime: anime ? [{ animeId: anime.id }] : [] });
        const out = { id: saved.id, imageUrl: saved.imageUrl || anime?.coverImageUrl || null };
        charLookupCache.set(cacheKey, out);
        return out;
      }
      await new Promise((r) => setTimeout(r, 350));
    } catch {}

    // Ensure characterId is never null so voting always works
    const fallbackChar = await prisma.character.create({
      data: {
        name: cleanName,
        imageUrl: anime?.coverImageUrl || null,
        dataSource: 'Curated 2026 Legend',
      },
    });
    if (anime) {
      await prisma.animeCharacter.upsert({
        where: { animeId_characterId: { animeId: anime.id, characterId: fallbackChar.id } },
        create: { animeId: anime.id, characterId: fallbackChar.id, role: 'SUPPORTING' },
        update: {},
      });
    }
    allChars.push({ ...fallbackChar, anime: anime ? [{ animeId: anime.id }] : [] });
    const fallbackOut = { id: fallbackChar.id, imageUrl: anime?.coverImageUrl || null };
    charLookupCache.set(cacheKey, fallbackOut);
    return fallbackOut;
  }

  async function resolvePerson(name: string, kind: 'VOICE' | 'DIRECTOR', preferredLang?: string): Promise<{ voiceActorId: string | null; staffId: string | null; imageUrl: string | null }> {
    const norm = normalizeStr(name);
    const cacheKey = `${kind}:${norm}`;
    if (staffLookupCache.has(cacheKey)) {
      const cached = staffLookupCache.get(cacheKey);
      if (cached) {
        return kind === 'VOICE'
          ? { voiceActorId: cached.id, staffId: null, imageUrl: cached.imageUrl }
          : { voiceActorId: null, staffId: cached.id, imageUrl: cached.imageUrl };
      }
    }

    if (kind === 'VOICE') {
      const va = allVAs.find((v) => normalizeStr(v.name) === norm || (norm.length >= 6 && normalizeStr(v.name).includes(norm)));
      if (va) {
        staffLookupCache.set(cacheKey, { id: va.id, imageUrl: va.imageUrl });
        return { voiceActorId: va.id, staffId: null, imageUrl: va.imageUrl };
      }
      try {
        const res = await aniListGraphQL<{ Staff: { id: number; name: { full: string; native?: string }; image?: { large?: string; medium?: string }; languageV2?: string } | null }>(
          STAFF_SEARCH_QUERY,
          { search: name }
        );
        if (res.Staff?.id) {
          const saved = await prisma.voiceActor.upsert({
            where: { aniListId: res.Staff.id },
            create: {
              aniListId: res.Staff.id,
              name: res.Staff.name.full,
              nameJapanese: res.Staff.name.native || null,
              language: preferredLang || (res.Staff.languageV2?.toUpperCase() === 'ENGLISH' ? 'ENGLISH' : 'JAPANESE'),
              imageUrl: res.Staff.image?.large || res.Staff.image?.medium || null,
              dataSource: 'AniList',
            },
            update: {},
          });
          allVAs.push(saved);
          staffLookupCache.set(cacheKey, { id: saved.id, imageUrl: saved.imageUrl });
          return { voiceActorId: saved.id, staffId: null, imageUrl: saved.imageUrl };
        }
        await new Promise((r) => setTimeout(r, 150));
      } catch {}
      // Jikan fallback for Voice Actor
      try {
        const jPerson = await jikanSearchPerson(name);
        if (jPerson) {
          const existingMal = await prisma.voiceActor.findFirst({ where: { malId: jPerson.malId } });
          const saved =
            existingMal ||
            (await prisma.voiceActor.create({
              data: {
                malId: jPerson.malId,
                name,
                language: preferredLang || 'JAPANESE',
                imageUrl: jPerson.imageUrl,
                dataSource: 'Jikan',
              },
            }));
          allVAs.push(saved);
          staffLookupCache.set(cacheKey, { id: saved.id, imageUrl: saved.imageUrl });
          return { voiceActorId: saved.id, staffId: null, imageUrl: saved.imageUrl };
        }
        await new Promise((r) => setTimeout(r, 350));
      } catch {}
      // Local fallback so voiceActorId is never null
      const fallbackVa = await prisma.voiceActor.create({
        data: {
          name,
          language: preferredLang || 'JAPANESE',
          dataSource: 'Curated 2026 Legend',
        },
      });
      allVAs.push(fallbackVa);
      staffLookupCache.set(cacheKey, { id: fallbackVa.id, imageUrl: fallbackVa.imageUrl });
      return { voiceActorId: fallbackVa.id, staffId: null, imageUrl: null };
    } else {
      const st = allStaff.find((s) => normalizeStr(s.name) === norm || (norm.length >= 6 && normalizeStr(s.name).includes(norm)));
      if (st) {
        staffLookupCache.set(cacheKey, { id: st.id, imageUrl: st.imageUrl });
        return { voiceActorId: null, staffId: st.id, imageUrl: st.imageUrl };
      }
      try {
        const res = await aniListGraphQL<{ Staff: { id: number; name: { full: string; native?: string }; image?: { large?: string; medium?: string } } | null }>(
          STAFF_SEARCH_QUERY,
          { search: name }
        );
        if (res.Staff?.id) {
          const saved = await prisma.staff.upsert({
            where: { aniListId: res.Staff.id },
            create: {
              aniListId: res.Staff.id,
              name: res.Staff.name.full,
              nameJapanese: res.Staff.name.native || null,
              imageUrl: res.Staff.image?.large || res.Staff.image?.medium || null,
              primaryRole: 'DIRECTOR',
            },
            update: {},
          });
          allStaff.push(saved);
          staffLookupCache.set(cacheKey, { id: saved.id, imageUrl: saved.imageUrl });
          return { voiceActorId: null, staffId: saved.id, imageUrl: saved.imageUrl };
        }
        await new Promise((r) => setTimeout(r, 150));
      } catch {}
    }

    staffLookupCache.set(cacheKey, null);
    return { voiceActorId: null, staffId: null, imageUrl: null };
  }

  console.log('2. Parsing and resolving all 57 categories and nominees...');
  const jsonCategories: JsonCategory[] = [];

  for (const catSpec of RAW_CATEGORIES) {
    // Upsert category in PostgreSQL
    const dbCat = await prisma.awardCategory.upsert({
      where: { editionId_slug: { editionId: edition.id, slug: catSpec.slug } },
      create: {
        editionId: edition.id,
        slug: catSpec.slug,
        name: catSpec.name,
        groupName: catSpec.groupName,
        nomineeType: catSpec.nomineeType,
        sortOrder: catSpec.number,
        active: true,
      },
      update: {
        name: catSpec.name,
        groupName: catSpec.groupName,
        nomineeType: catSpec.nomineeType,
        sortOrder: catSpec.number,
        active: true,
      },
    });

    const nominees: JsonNominee[] = [];
    const seenNomKeys = new Set<string>();

    for (let idx = 0; idx < catSpec.rawEntries.length; idx++) {
      const raw = catSpec.rawEntries[idx].trim();
      const needsReview = /\[verify[^\]]*\]/i.test(raw);
      const cleaned = raw.replace(/\s*\[verify[^\]]*\]\s*/gi, '').trim();
      const nomId = deterministicUuid(`${catSpec.slug}:${idx}:${cleaned}`);

      // Prevent duplicate entries in same category if any accidental duplicate exists
      const dedupeKey = normalizeStr(cleaned);
      if (seenNomKeys.has(dedupeKey)) continue;
      seenNomKeys.add(dedupeKey);

      if (catSpec.slug === 'best-character-duo') {
        // Format: "A & B (CODE)"
        const m = cleaned.match(/^(.+?)\s*\(([A-Z0-9]+)\)$/);
        const pairStr = m ? m[1].trim() : cleaned;
        const showCode = m ? m[2] : '';
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const [c1Raw, c2Raw] = pairStr.split('&').map((x) => x.trim());
        const r1 = await resolveCharacter(c1Raw, showCode);
        const r2 = await resolveCharacter(c2Raw || c1Raw, showCode);
        const showCover = anime?.coverImageUrl || null;
        const img1 = r1.imageUrl || showCover;
        const img2 = r2.imageUrl || showCover;

        nominees.push({
          id: nomId,
          name: pairStr,
          displayName: showEntry ? `${pairStr} from ${showEntry.title}` : pairStr,
          show: showEntry?.title || showCode,
          showCode,
          type: 'CHARACTER',
          image: img1 || img2 || showCover,
          needsReview,
          subtitle: showEntry?.title || showCode,
          duo: {
            character1Name: c1Raw,
            character1Image: img1,
            character2Name: c2Raw || c1Raw,
            character2Image: img2,
            showCoverImage: showCover,
          },
          characterId: r1.id,
          animeId: anime?.id || null,
        });
      } else if (catSpec.slug === 'best-episode') {
        // Format: "CODE: Episode N (desc)" or "CODE: description"
        const colonIdx = cleaned.indexOf(':');
        const showCode = colonIdx > 0 ? cleaned.slice(0, colonIdx).trim() : '';
        const epDetail = colonIdx > 0 ? cleaned.slice(colonIdx + 1).trim() : cleaned;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const display = showEntry ? `${showEntry.title}: ${epDetail}` : cleaned;

        nominees.push({
          id: nomId,
          name: display,
          displayName: display,
          show: showEntry?.title || showCode,
          showCode,
          type: 'ANIME',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: showEntry?.seasonGroup || '2026',
          episodeInfo: {
            showTitle: showEntry?.title || showCode,
            episodeLabel: epDetail,
          },
          animeId: anime?.id || null,
        });
      } else if (catSpec.slug === 'best-fight-scene' || catSpec.slug === 'best-emotional-scene') {
        // Format: "CODE: scene desc" or "CODE"
        const colonIdx = cleaned.indexOf(':');
        const showCode = colonIdx > 0 ? cleaned.slice(0, colonIdx).trim() : cleaned;
        const sceneDesc = colonIdx > 0 ? cleaned.slice(colonIdx + 1).trim() : '';
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const display = showEntry ? (sceneDesc ? `${showEntry.title}: ${sceneDesc}` : showEntry.title) : cleaned;

        nominees.push({
          id: nomId,
          name: display,
          displayName: display,
          show: showEntry?.title || showCode,
          showCode,
          type: 'ANIME',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: showEntry?.seasonGroup || '2026',
          description: sceneDesc || null,
          animeId: anime?.id || null,
        });
      } else if (catSpec.slug === 'best-insert-song') {
        const showCode = cleaned;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const trackTitle = `Insert Song — ${showEntry?.title || showCode}`;
        const existingTrack = anime
          ? await prisma.musicTrack.findFirst({ where: { animeId: anime.id, trackType: 'INSERT' } })
          : null;
        const track =
          existingTrack ||
          (await prisma.musicTrack.create({
            data: {
              animeId: anime?.id || null,
              title: trackTitle,
              trackType: 'INSERT',
              coverImageUrl: anime?.coverImageUrl || null,
            },
          }));

        nominees.push({
          id: nomId,
          name: '',
          displayName: `Insert Song from ${showEntry?.title || showCode}`,
          show: showEntry?.title || showCode,
          showCode,
          type: 'MUSIC',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: `${showEntry?.title || showCode} (${showEntry?.seasonGroup || '2026'})`,
          animeId: anime?.id || null,
          musicTrackId: track.id,
        });
      } else if (catSpec.slug === 'best-opening' || catSpec.slug === 'best-ending') {
        // Format: "“Song” Artist (CODE)" or "“Song” Artist"
        const m = cleaned.match(/\(([A-Z0-9]+)\)$/);
        const showCode = m ? m[1] : '';
        const withoutCode = m ? cleaned.slice(0, m.index).trim() : cleaned;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);

        const songMatch = withoutCode.match(/^[“"](.+?)[”"]\s*(.*)$/);
        const songName = songMatch ? songMatch[1].trim() : withoutCode;
        const artist = songMatch ? songMatch[2].trim() : '';

        const trackType = catSpec.slug === 'best-opening' ? 'OPENING' : 'ENDING';
        let track = await prisma.musicTrack.findFirst({
          where: { title: songName, trackType },
        });
        if (!track) {
          track = await prisma.musicTrack.create({
            data: {
              animeId: anime?.id || null,
              title: songName,
              artist: artist || null,
              vocalist: artist || null,
              trackType,
              coverImageUrl: anime?.coverImageUrl || null,
            },
          });
        }

        const display = showEntry
          ? `${withoutCode} from ${showEntry.title}`
          : withoutCode;

        nominees.push({
          id: nomId,
          name: withoutCode,
          displayName: display,
          show: showEntry?.title || (showCode || '2026 Anime (Verify)'),
          showCode,
          type: 'MUSIC',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: [artist, showEntry?.title].filter(Boolean).join(' · ') || null,
          animeId: anime?.id || null,
          musicTrackId: track.id,
        });
      } else if (catSpec.slug === 'best-soundtrack' || catSpec.slug === 'best-background-music') {
        const showCode = cleaned;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const trackType = catSpec.slug === 'best-soundtrack' ? 'OST' : 'BGM';
        const title = `${showEntry?.title || showCode} ${trackType === 'OST' ? 'Original Soundtrack' : 'Background Music'}`;
        let track = await prisma.musicTrack.findFirst({ where: { title, trackType } });
        if (!track) {
          track = await prisma.musicTrack.create({
            data: {
              animeId: anime?.id || null,
              title,
              trackType,
              coverImageUrl: anime?.coverImageUrl || null,
            },
          });
        }
        nominees.push({
          id: nomId,
          name: title,
          displayName: title,
          show: showEntry?.title || showCode,
          showCode,
          type: 'MUSIC',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: showEntry?.seasonGroup || '2026',
          animeId: anime?.id || null,
          musicTrackId: track.id,
        });
      } else if (catSpec.slug === 'best-anime-studio') {
        const m = cleaned.match(/^(.+?)\s*\(([^)]+)\)$/);
        const studioName = m ? m[1].trim() : cleaned;
        const showsText = m ? m[2].trim() : '';
        let studio = allStudios.find((s) => normalizeStr(s.name) === normalizeStr(studioName));
        if (!studio) {
          studio = await prisma.studio.create({
            data: { name: studioName, isAnimationStudio: true },
            select: { id: true, name: true, imageUrl: true },
          });
          allStudios.push(studio);
        }
        // Try to find cover artwork from the studio's mentioned anime
        const firstShowKey = showsText.split(',')[0]?.trim();
        const linkedAnime = firstShowKey ? findBestAnimeMatch([firstShowKey]) : undefined;
        const img = linkedAnime?.coverImageUrl || studio.imageUrl || null;

        nominees.push({
          id: nomId,
          name: studioName,
          displayName: showsText ? `${studioName} (${showsText})` : studioName,
          show: showsText,
          showCode: '',
          type: 'STUDIO',
          image: img,
          needsReview,
          subtitle: showsText || 'Animation Studio',
          studioId: studio.id,
          animeId: linkedAnime?.id || null,
        });
      } else if (catSpec.slug === 'best-animation') {
        // CODE only -> map to primary animation studio of that show (and keep show cover art!)
        const showCode = cleaned;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const studioRel = anime
          ? await prisma.animeStudio.findFirst({
              where: { animeId: anime.id },
              include: { studio: true },
            })
          : null;
        let studioId = studioRel?.studioId || null;
        let studioName = studioRel?.studio.name || null;
        if (!studioId) {
          const fallbackStudio = await prisma.studio.upsert({
            where: { name: `${showEntry?.title || showCode} Production Studio` },
            create: { name: `${showEntry?.title || showCode} Production Studio`, isAnimationStudio: true },
            update: {},
          });
          studioId = fallbackStudio.id;
          studioName = fallbackStudio.name;
        }
        nominees.push({
          id: nomId,
          name: showEntry?.title || showCode,
          displayName: showEntry?.title || showCode,
          show: showEntry?.title || showCode,
          showCode,
          type: 'STUDIO',
          image: anime?.coverImageUrl || null,
          needsReview,
          subtitle: studioName || showEntry?.seasonGroup || '2026',
          studioId,
          animeId: anime?.id || null,
        });
      } else if (catSpec.slug === 'best-direction') {
        // Format: "CODE (Director Name)" or "CODE"
        const m = cleaned.match(/^([A-Z0-9]+)\s*\(([^)]+)\)$/);
        const showCode = m ? m[1] : cleaned;
        const dirName = m ? m[2].trim() : null;
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);

        let resolvedDirName = dirName;
        let staffId: string | null = null;
        let personImg: string | null = null;

        if (dirName) {
          const p = await resolvePerson(dirName.split('&')[0].trim(), 'DIRECTOR');
          staffId = p.staffId;
          personImg = p.imageUrl;
        } else if (anime) {
          const st = await prisma.animeStaff.findFirst({
            where: { animeId: anime.id, role: 'DIRECTOR' },
            include: { staff: true },
          });
          if (st) {
            resolvedDirName = st.staff.name;
            staffId = st.staff.id;
            personImg = st.staff.imageUrl;
          }
        }

        if (!staffId) {
          const fallback = await prisma.staff.create({
            data: { name: resolvedDirName || `${showEntry?.title || showCode} Director`, primaryRole: 'DIRECTOR' },
          });
          staffId = fallback.id;
        }

        const display = resolvedDirName
          ? `${resolvedDirName} from ${showEntry?.title || showCode}`
          : showEntry?.title || showCode;

        nominees.push({
          id: nomId,
          name: resolvedDirName || (showEntry?.title || showCode),
          displayName: display,
          show: showEntry?.title || showCode,
          showCode,
          type: 'PERSON',
          image: personImg || anime?.coverImageUrl || null,
          needsReview,
          subtitle: showEntry?.title || showCode,
          staffId,
          animeId: anime?.id || null,
        });
      } else if (catSpec.nomineeType === 'PERSON') {
        // Voice Acting categories:
        // "Performer Name (Char, CODE)" or "Performer as Char (CODE)" or "Performer Name"
        let performer = cleaned;
        let charName = '';
        let showCode = '';

        const asMatch = cleaned.match(/^(.+?)\s+as\s+(.+?)\s*\(([A-Z0-9]+)\)$/);
        const commaMatch = cleaned.match(/^(.+?)\s*\(([^,]+),\s*([A-Z0-9]+)\)$/);

        if (asMatch) {
          performer = asMatch[1].trim();
          charName = asMatch[2].trim();
          showCode = asMatch[3].trim();
        } else if (commaMatch) {
          performer = commaMatch[1].trim();
          charName = commaMatch[2].trim();
          showCode = commaMatch[3].trim();
        }

        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const lang = catSpec.slug.includes('english') ? 'ENGLISH' : 'JAPANESE';
        const p = await resolvePerson(performer, 'VOICE', lang);

        const display = showEntry
          ? `${performer}${charName ? ` (${charName})` : ''} from ${showEntry.title}`
          : performer;

        nominees.push({
          id: nomId,
          name: performer,
          displayName: display,
          show: showEntry?.title || (showCode || '2026 Role'),
          showCode,
          type: 'PERSON',
          image: p.imageUrl || anime?.coverImageUrl || null,
          needsReview,
          subtitle: [charName, showEntry?.title].filter(Boolean).join(' · ') || `${lang} Voice Cast`,
          voiceActorId: p.voiceActorId,
          animeId: anime?.id || null,
        });
      } else if (catSpec.nomineeType === 'CHARACTER') {
        // Format: "Character Name (CODE)"
        const m = cleaned.match(/^(.+?)\s*\(([A-Z0-9]+)\)$/);
        const charName = m ? m[1].trim() : cleaned;
        const showCode = m ? m[2].trim() : '';
        const showEntry = SHOW_LEGEND[showCode];
        const anime = codeToAnime.get(showCode);
        const cRes = await resolveCharacter(charName, showCode);

        const display = showEntry ? `${charName} from ${showEntry.title}` : charName;
        if (!cRes.imageUrl) missingImagesList.push(`${catSpec.name}: ${display}`);

        nominees.push({
          id: nomId,
          name: charName,
          displayName: display,
          show: showEntry?.title || showCode,
          showCode,
          type: 'CHARACTER',
          image: cRes.imageUrl,
          needsReview,
          subtitle: showEntry?.title || showCode,
          characterId: cRes.id,
          animeId: anime?.id || null,
        });
      } else {
        // ANIME category (Show code OR Most Anticipated Sequel free text)
        const showEntry = SHOW_LEGEND[cleaned];
        if (showEntry) {
          const anime = codeToAnime.get(cleaned);
          if (!anime?.coverImageUrl) missingImagesList.push(`${catSpec.name}: ${showEntry.title}`);
          nominees.push({
            id: nomId,
            name: showEntry.title,
            displayName: showEntry.title,
            show: showEntry.title,
            showCode: cleaned,
            type: 'ANIME',
            image: anime?.coverImageUrl || null,
            needsReview,
            subtitle: showEntry.seasonGroup,
            animeId: anime?.id || null,
          });
        } else {
          // Anticipated Sequel entry e.g. "Frieren Season 3 (date TBA)"
          const baseTitle = cleaned.replace(/\([^)]*\)/g, '').replace(/Season \d+.*|Part \d+.*|next season.*/gi, '').trim();
          let matchedAnime = findBestAnimeMatch([baseTitle]);
          if (!matchedAnime) {
            const jSeq = await jikanSearchAnime(baseTitle);
            matchedAnime = await prisma.anime.create({
              data: {
                malId: jSeq?.malId || null,
                titleEnglish: cleaned,
                titleRomaji: cleaned,
                coverImageUrl: jSeq?.imageUrl || null,
                releaseYear: 2026,
                verificationStatus: 'NEEDS_REVIEW',
                dataSource: 'Curated 2026 Legend',
                eligibility: { create: { status: 'PROVISIONAL', has2026Premiere: false } },
              },
              select: {
                id: true,
                aniListId: true,
                titleEnglish: true,
                titleRomaji: true,
                coverImageUrl: true,
                releaseYear: true,
                format: true,
                popularity: true,
              },
            });
            dbAnime.push(matchedAnime);
          }
          if (!matchedAnime?.coverImageUrl) missingImagesList.push(`${catSpec.name}: ${cleaned}`);
          nominees.push({
            id: nomId,
            name: cleaned,
            displayName: cleaned,
            show: cleaned,
            showCode: '',
            type: 'ANIME',
            image: matchedAnime?.coverImageUrl || null,
            needsReview,
            subtitle: 'Upcoming Sequel (Post-2026)',
            animeId: matchedAnime.id,
          });
        }
      }
    }

    jsonCategories.push({
      id: dbCat.id,
      slug: catSpec.slug,
      name: catSpec.name,
      groupName: catSpec.groupName,
      nomineeType: catSpec.nomineeType,
      nominees,
    });
  }

  // 3. Write clean JSON file data/nominees-2026.json (Rule 8)
  const jsonOutput = {
    editionYear: 2026,
    editionName: 'OTIKON AWARD 2026',
    updatedAt: new Date().toISOString(),
    imageAttribution: 'Images belong to their respective owners.',
    categories: jsonCategories,
  };
  await fs.mkdir(path.join(process.cwd(), 'data'), { recursive: true });
  await fs.writeFile(
    path.join(process.cwd(), 'data', 'nominees-2026.json'),
    JSON.stringify(jsonOutput, null, 2),
    'utf8'
  );

  // 4. Sync PostgreSQL nominations while preserving ALL existing user accounts and votes!
  console.log('3. Replacing PostgreSQL nominations while preserving existing votes...');
  const existingVotes = await prisma.vote.findMany({
    select: { id: true, categoryId: true, nominationId: true },
  });
  const votedNomIds = new Set(existingVotes.map((v) => v.nominationId));

  // Delete unvoted old nominations
  await prisma.nomination.deleteMany({
    where: {
      id: { notIn: [...votedNomIds] },
    },
  });

  // Load remaining voted nominations
  const remainingVotedNoms = await prisma.nomination.findMany({
    where: { id: { in: [...votedNomIds] } },
  });

  const retiredVotedNoms = new Set<string>(remainingVotedNoms.map((n) => n.id));
  let totalAdded = 0;
  const orderBaseMs = Date.now();

  for (const cat of jsonCategories) {
    for (let nomIdx = 0; nomIdx < cat.nominees.length; nomIdx++) {
      const nom = cat.nominees[nomIdx];
      const orderedApprovedAt = new Date(orderBaseMs + nomIdx * 100);
      const metadataObj = {
        showCode: nom.showCode,
        showTitle: nom.show,
        needsReview: nom.needsReview,
        ...(nom.duo
          ? {
              kind: 'DUO',
              character1: { name: nom.duo.character1Name, imageUrl: nom.duo.character1Image, source: 'AniList' },
              character2: { name: nom.duo.character2Name, imageUrl: nom.duo.character2Image, source: 'AniList' },
              animeTitle: nom.show,
            }
          : nom.episodeInfo
            ? {
                kind: 'EPISODE',
                animeTitle: nom.episodeInfo.showTitle,
                episodeTitle: nom.episodeInfo.episodeLabel,
              }
            : { kind: nom.type }),
      };

      // Check if an existing voted nomination in this category matches this nominee
      const matchedVoted = remainingVotedNoms.find(
        (v) =>
          v.categoryId === cat.id &&
          retiredVotedNoms.has(v.id) &&
          (normalizeStr(v.nomineeLabel) === normalizeStr(nom.displayName) ||
            normalizeStr(v.nomineeLabel) === normalizeStr(nom.name) ||
            (nom.animeId && v.animeId === nom.animeId))
      );

      const verificationStatus = nom.needsReview ? 'NEEDS_REVIEW' : 'VERIFIED';

      if (matchedVoted) {
        retiredVotedNoms.delete(matchedVoted.id);
        await prisma.nomination.update({
          where: { id: matchedVoted.id },
          data: {
            animeId: nom.animeId || null,
            characterId: nom.characterId || null,
            voiceActorId: nom.voiceActorId || null,
            musicTrackId: nom.musicTrackId || null,
            studioId: nom.studioId || null,
            staffId: nom.staffId || null,
            nomineeLabel: nom.displayName,
            nomineeSubtitle: nom.subtitle || null,
            imageUrl: nom.image,
            description: nom.description || null,
            sourceName: 'AniList / Curated 2026 Legend',
            verificationStatus,
            metadata: metadataObj,
            approvedAt: orderedApprovedAt,
            removedAt: null,
            removedReason: null,
          },
        });
      } else {
        await prisma.nomination.create({
          data: {
            id: nom.id,
            categoryId: cat.id,
            animeId: nom.animeId || null,
            characterId: nom.characterId || null,
            voiceActorId: nom.voiceActorId || null,
            musicTrackId: nom.musicTrackId || null,
            studioId: nom.studioId || null,
            staffId: nom.staffId || null,
            nomineeLabel: nom.displayName,
            nomineeSubtitle: nom.subtitle || null,
            imageUrl: nom.image,
            description: nom.description || null,
            sourceName: 'AniList / Curated 2026 Legend',
            verificationStatus,
            metadata: metadataObj,
            approvedBy: admin.id,
            approvedAt: orderedApprovedAt,
          },
        });
      }
      totalAdded++;
    }
  }

  // Soft-retire any remaining voted nominations that were not in the new 2026 slate
  if (retiredVotedNoms.size > 0) {
    await prisma.nomination.updateMany({
      where: { id: { in: [...retiredVotedNoms] } },
      data: {
        removedAt: new Date(),
        removedReason: 'Replaced by curated OTIKON AWARDS 2026 nominee list (vote preserved).',
      },
    });
  }

  console.log('\n=== REPLACEMENT COMPLETE ===');
  console.log(`Total Categories: ${jsonCategories.length}`);
  console.log(`Total Nominees Loaded: ${totalAdded}`);
  console.log(`Preserved Votes: ${existingVotes.length} (soft-retired unmapped voted rows: ${retiredVotedNoms.size})`);
  console.log(`Unresolved Legend Shows (${unresolvedShows.length}):`, unresolvedShows);
  console.log(`Missing Images (${missingImagesList.length}):`, missingImagesList.slice(0, 30));
  console.log('\nCounts per category:');
  for (const c of jsonCategories) {
    console.log(`- ${c.name}: ${c.nominees.length}`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });

import type { TrackType } from '@prisma/client';
import { prisma } from './prisma';
import { fuzzyDateToDate, getAnimePage, type Anime } from './anilist';
import { evaluate2026Eligibility } from './eligibility';
import { fetchMalAnimeById, isMalConfigured, parseMalThemeText } from './mal';
import { logError, logInfo } from './logger';

function mapStaffRole(rawRole: string): string {
  const r = rawRole.toUpperCase();
  if (r.includes('DIRECTOR') && r.includes('ART')) return 'ART_DIRECTOR';
  if (r.includes('DIRECTOR') && r.includes('SOUND')) return 'SOUND_DIRECTOR';
  if (r.includes('DIRECTOR') && r.includes('PHOTOGRAPHY')) return 'CINEMATOGRAPHER';
  if (r.includes('CHIEF DIRECTOR') || r === 'DIRECTOR') return 'DIRECTOR';
  if (r.includes('SERIES COMPOSITION')) return 'SERIES_COMPOSER';
  if (r.includes('SCRIPT') || r.includes('SCREENPLAY')) return 'SCREENWRITER';
  if (r.includes('WRITER')) return 'WRITER';
  if (r.includes('CHARACTER DESIGN')) return 'CHARACTER_DESIGNER';
  if (r.includes('MUSIC') || r.includes('COMPOSER')) return 'MUSIC_COMPOSER';
  if (r.includes('ANIMATION') || r.includes('KEY ANIMATION')) return 'ANIMATOR';
  if (r.includes('EDITOR')) return 'EDITOR';
  if (r.includes('PRODUCER')) return 'PRODUCER';
  if (r.includes('ORIGINAL CREATOR') || r.includes('ORIGINAL STORY')) return 'ORIGINAL_CREATOR';
  return 'OTHER';
}

function mapCharacterCategory(role: string, index: number): string {
  if (role === 'MAIN') {
    return index === 0 ? 'MAIN_PROTAGONIST' : 'DEUTERAGONIST';
  }
  if (role === 'SUPPORTING') {
    return index < 4 ? 'MAJOR_SUPPORTING' : 'MINOR_SUPPORTING';
  }
  return 'RECURRING';
}

function mapLanguage(lang?: string | null): string {
  if (!lang) return 'JAPANESE';
  const up = lang.toUpperCase();
  if (up.includes('JAPAN')) return 'JAPANESE';
  if (up.includes('ENGLISH')) return 'ENGLISH';
  return up;
}

export type UpsertStats = {
  created: boolean;
  updated: boolean;
  conflict: boolean;
  animeId: string;
};

export async function persistRichAnimeRecord(item: Anime, importJobId: string): Promise<UpsertStats> {
  const existing = await prisma.anime.findUnique({
    where: { aniListId: item.id },
    select: { id: true, malId: true },
  });

  let safeMalId = item.idMal ?? null;
  let conflictFlag = false;
  let conflictReason: string | null = null;

  if (safeMalId !== null) {
    const malOwner = await prisma.anime.findUnique({
      where: { malId: safeMalId },
      select: { id: true, aniListId: true },
    });
    if (malOwner && malOwner.aniListId !== item.id) {
      conflictFlag = true;
      conflictReason = `MAL ID ${safeMalId} is already assigned to Anime ${malOwner.id} (AniList ${malOwner.aniListId}).`;
      safeMalId = null;
    }
  }

  const startDate = fuzzyDateToDate(item.startDate);
  const endDate = fuzzyDateToDate(item.endDate);

  const officialSiteLink = item.externalLinks?.find((l) => l.type === 'INFO' || /official/i.test(l.site))?.url || item.siteUrl || null;
  const trailerUrl =
    item.trailer?.id && item.trailer?.site === 'youtube'
      ? `https://www.youtube.com/watch?v=${item.trailer.id}`
      : item.trailer?.id && item.trailer?.site === 'dailymotion'
        ? `https://www.dailymotion.com/video/${item.trailer.id}`
        : null;

  const originalCreatorEdge = item.staff?.edges?.find((s) => /original/i.test(s.role));
  const episodeAirDates = (item.airingSchedule?.nodes || [])
    .filter((n) => n.airingAt > 0)
    .map((n) => new Date(n.airingAt * 1000));

  const confirmedEpisodes2026 = episodeAirDates.filter(
    (d) => d.getUTCFullYear() === 2026
  ).length;

  const evalResult = evaluate2026Eligibility({
    releaseYear: item.seasonYear ?? startDate?.getUTCFullYear() ?? null,
    startDate,
    endDate,
    format: item.format,
    status: item.status,
    title: item.title.english || item.title.romaji,
    synopsis: item.description,
    episodeAirDates,
  });

  const animeData = {
    malId: safeMalId ?? existing?.malId ?? null,
    titleEnglish: item.title.english ?? null,
    titleRomaji: item.title.romaji,
    titleJapanese: item.title.native ?? null,
    synopsis: item.description ?? null,
    format: item.format ?? null,
    status: item.status ?? null,
    releaseYear: item.seasonYear ?? startDate?.getUTCFullYear() ?? null,
    releaseSeason: item.season ?? null,
    startDate,
    endDate,
    announcedEpisodes: item.episodes ?? null,
    confirmedEpisodes: confirmedEpisodes2026 > 0 ? confirmedEpisodes2026 : item.status === 'FINISHED' ? item.episodes ?? null : null,
    duration: item.duration ?? null,
    sourceMaterial: item.source ?? null,
    originalCreator: originalCreatorEdge?.node?.name?.full ?? null,
    officialWebsite: officialSiteLink,
    trailerUrl,
    coverImageUrl: item.coverImage?.extraLarge || item.coverImage?.large || null,
    bannerImageUrl: item.bannerImage ?? null,
    averageScore: item.averageScore ?? null,
    popularity: item.popularity ?? null,
    isRecap: evalResult.isRecap,
    dataSource: 'AniList',
    sourceData: item as unknown as object,
  };

  const saved = await prisma.anime.upsert({
    where: { aniListId: item.id },
    create: { aniListId: item.id, ...animeData },
    update: animeData,
    select: { id: true },
  });

  // Preserve raw source snapshot
  await prisma.sourceRecord.upsert({
    where: {
      source_externalId_importJobId: {
        source: 'AniList',
        externalId: String(item.id),
        importJobId,
      },
    },
    create: {
      source: 'AniList',
      externalId: String(item.id),
      entityType: 'ANIME',
      animeId: saved.id,
      importJobId,
      rawData: item as unknown as object,
      conflictFlag,
      conflictReason,
    },
    update: {
      rawData: item as unknown as object,
      conflictFlag,
      conflictReason,
    },
  });

  // Eligibility: never overwrite an already admin-reviewed status
  const existingElig = await prisma.animeEligibility.findUnique({ where: { animeId: saved.id } });
  if (!existingElig) {
    await prisma.animeEligibility.create({
      data: {
        animeId: saved.id,
        status: evalResult.status,
        reason: evalResult.reason,
        has2026Premiere: evalResult.has2026Premiere,
        has2026Episodes: evalResult.has2026Episodes,
        isRecap: evalResult.isRecap,
      },
    });
  } else if (!existingElig.reviewedAt) {
    await prisma.animeEligibility.update({
      where: { animeId: saved.id },
      data: {
        status: evalResult.status,
        reason: evalResult.reason,
        has2026Premiere: evalResult.has2026Premiere,
        has2026Episodes: evalResult.has2026Episodes,
        isRecap: evalResult.isRecap,
      },
    });
  }

  // Alternative titles
  for (const syn of (item.synonyms || []).slice(0, 12)) {
    const clean = syn.trim();
    if (!clean) continue;
    await prisma.animeAlternativeTitle.upsert({
      where: { animeId_title: { animeId: saved.id, title: clean } },
      create: { animeId: saved.id, title: clean },
      update: {},
    });
  }

  // Genres & Themes
  for (const genre of item.genres || []) {
    await prisma.animeGenre.upsert({
      where: { animeId_name_kind: { animeId: saved.id, name: genre, kind: 'GENRE' } },
      create: { animeId: saved.id, name: genre, kind: 'GENRE' },
      update: {},
    });
  }
  for (const tag of (item.tags || []).slice(0, 10)) {
    if (tag.isMediaSpoiler) continue;
    await prisma.animeGenre.upsert({
      where: { animeId_name_kind: { animeId: saved.id, name: tag.name, kind: 'THEME' } },
      create: { animeId: saved.id, name: tag.name, kind: 'THEME' },
      update: {},
    });
  }

  // Season record
  if (item.seasonYear && item.season) {
    await prisma.animeSeason.upsert({
      where: {
        animeId_year_season_courNumber: {
          animeId: saved.id,
          year: item.seasonYear,
          season: item.season,
          courNumber: 1,
        },
      },
      create: { animeId: saved.id, year: item.seasonYear, season: item.season, courNumber: 1 },
      update: {},
    });
  }

  // Studios
  for (const sEdge of item.studios?.edges || []) {
    const st = sEdge.node;
    if (!st?.name) continue;
    const studioRow = await prisma.studio.upsert({
      where: { name: st.name },
      create: {
        aniListId: st.id,
        name: st.name,
        isAnimationStudio: Boolean(st.isAnimationStudio),
        website: st.siteUrl || null,
        imageUrl: item.coverImage?.large || null,
      },
      update: {
        aniListId: st.id,
        isAnimationStudio: Boolean(st.isAnimationStudio),
        website: st.siteUrl || undefined,
      },
      select: { id: true },
    });

    await prisma.animeStudio.upsert({
      where: { animeId_studioId: { animeId: saved.id, studioId: studioRow.id } },
      create: {
        animeId: saved.id,
        studioId: studioRow.id,
        role: sEdge.isMain ? 'ANIMATION_STUDIO' : 'PRODUCER',
      },
      update: {
        role: sEdge.isMain ? 'ANIMATION_STUDIO' : 'PRODUCER',
      },
    });
  }

  // Staff + Music Composer / Theme credits
  for (const stEdge of item.staff?.edges || []) {
    const person = stEdge.node;
    if (!person?.name?.full) continue;
    const mappedRole = mapStaffRole(stEdge.role || '');
    const staffRow = await prisma.staff.upsert({
      where: { aniListId: person.id },
      create: {
        aniListId: person.id,
        name: person.name.full,
        nameJapanese: person.name.native || null,
        imageUrl: person.image?.large || null,
        biography: person.description || null,
        primaryRole: mappedRole,
      },
      update: {
        name: person.name.full,
        nameJapanese: person.name.native || undefined,
        imageUrl: person.image?.large || undefined,
      },
      select: { id: true },
    });

    await prisma.animeStaff.upsert({
      where: {
        animeId_staffId_role: {
          animeId: saved.id,
          staffId: staffRow.id,
          role: mappedRole,
        },
      },
      create: {
        animeId: saved.id,
        staffId: staffRow.id,
        role: mappedRole,
        roleDetail: stEdge.role || null,
      },
      update: { roleDetail: stEdge.role || null },
    });

    // If role is Theme Song Performance / Music, ensure we also index real music credit if absent
    const rawLower = (stEdge.role || '').toLowerCase();
    if (rawLower.includes('theme song') || rawLower === 'music') {
      const trackType: TrackType = rawLower.includes('opening')
        ? 'OPENING'
        : rawLower.includes('ending')
          ? 'ENDING'
          : rawLower.includes('insert')
            ? 'INSERT'
            : 'OST';
      const trackTitle =
        trackType === 'OST'
          ? `${item.title.english || item.title.romaji} Original Soundtrack`
          : `${item.title.english || item.title.romaji} ${trackType === 'OPENING' ? 'Opening Theme' : trackType === 'ENDING' ? 'Ending Theme' : 'Theme Song'}`;

      const existingTrack = await prisma.musicTrack.findFirst({
        where: { animeId: saved.id, trackType, title: trackTitle },
      });
      if (!existingTrack) {
        await prisma.musicTrack.create({
          data: {
            animeId: saved.id,
            title: trackTitle,
            artist: person.name.full,
            composer: mappedRole === 'MUSIC_COMPOSER' ? person.name.full : null,
            vocalist: rawLower.includes('performance') ? person.name.full : null,
            trackType,
            coverImageUrl: item.coverImage?.extraLarge || item.coverImage?.large || null,
            officialStreamUrl: item.externalLinks?.find((l) => /spotify|apple|youtube/i.test(l.site))?.url || null,
            sourceUrl: item.siteUrl || null,
          },
        });
      }
    }
  }

  // Characters & Voice Actors
  const charEdges = item.characters?.edges || [];
  for (let i = 0; i < charEdges.length; i++) {
    const cEdge = charEdges[i];
    const ch = cEdge.node;
    if (!ch?.name?.full) continue;

    const category = mapCharacterCategory(cEdge.role || 'SUPPORTING', i);
    const charRow = await prisma.character.upsert({
      where: { aniListId: ch.id },
      create: {
        aniListId: ch.id,
        name: ch.name.full,
        nameJapanese: ch.name.native || null,
        alternativeNames: (ch.name.alternative || []).filter(Boolean),
        imageUrl: ch.image?.large || ch.image?.medium || null,
        background: ch.description || null,
        category,
        popularity: ch.favourites ?? null,
        dataSource: 'AniList',
      },
      update: {
        name: ch.name.full,
        nameJapanese: ch.name.native || undefined,
        imageUrl: ch.image?.large || ch.image?.medium || undefined,
        popularity: ch.favourites ?? undefined,
      },
      select: { id: true },
    });

    await prisma.animeCharacter.upsert({
      where: { animeId_characterId: { animeId: saved.id, characterId: charRow.id } },
      create: {
        animeId: saved.id,
        characterId: charRow.id,
        role: cEdge.role || 'SUPPORTING',
        characterCategory: category,
      },
      update: {
        role: cEdge.role || 'SUPPORTING',
      },
    });

    for (const va of cEdge.voiceActors || []) {
      if (!va?.name?.full) continue;
      const lang = mapLanguage(va.languageV2);
      const vaRow = await prisma.voiceActor.upsert({
        where: { aniListId: va.id },
        create: {
          aniListId: va.id,
          name: va.name.full,
          nameJapanese: va.name.native || null,
          language: lang,
          imageUrl: va.image?.large || va.image?.medium || null,
          biography: va.description || null,
          dataSource: 'AniList',
        },
        update: {
          name: va.name.full,
          nameJapanese: va.name.native || undefined,
          imageUrl: va.image?.large || va.image?.medium || undefined,
        },
        select: { id: true },
      });

      await prisma.characterVoiceActor.upsert({
        where: {
          characterId_voiceActorId_animeId_language: {
            characterId: charRow.id,
            voiceActorId: vaRow.id,
            animeId: saved.id,
            language: lang,
          },
        },
        create: {
          characterId: charRow.id,
          voiceActorId: vaRow.id,
          animeId: saved.id,
          language: lang,
        },
        update: {},
      });
    }
  }

  // Episodes from airingSchedule
  for (const ep of item.airingSchedule?.nodes || []) {
    if (!ep.episode) continue;
    const airDate = ep.airingAt ? new Date(ep.airingAt * 1000) : null;
    const is2026Eligible = Boolean(airDate && airDate.getUTCFullYear() === 2026);
    await prisma.episode.upsert({
      where: { animeId_episodeNumber: { animeId: saved.id, episodeNumber: ep.episode } },
      create: {
        animeId: saved.id,
        episodeNumber: ep.episode,
        title: `Episode ${ep.episode}`,
        airDate,
        duration: item.duration ?? null,
        is2026Eligible,
      },
      update: {
        airDate,
        is2026Eligible,
      },
    });
  }

  // Relations
  for (const rel of item.relations?.edges || []) {
    if (!rel.node?.id) continue;
    const target = await prisma.anime.findUnique({
      where: { aniListId: rel.node.id },
      select: { id: true },
    });
    await prisma.animeRelation.upsert({
      where: {
        animeId_relationType_relatedAniListId: {
          animeId: saved.id,
          relationType: rel.relationType,
          relatedAniListId: rel.node.id,
        },
      },
      create: {
        animeId: saved.id,
        relatedAnimeId: target?.id || null,
        relatedAniListId: rel.node.id,
        relationType: rel.relationType,
        relatedTitle: rel.node.title?.english || rel.node.title?.romaji || null,
        relatedFormat: rel.node.format || null,
        relatedCoverUrl: rel.node.coverImage?.large || null,
      },
      update: {
        relatedAnimeId: target?.id || undefined,
        relatedTitle: rel.node.title?.english || rel.node.title?.romaji || undefined,
      },
    });
  }

  // Optional MAL v2 enrichment if MAL_CLIENT_ID is configured
  if (safeMalId && isMalConfigured()) {
    const malData = await fetchMalAnimeById(safeMalId);
    if (malData) {
      await prisma.sourceRecord.upsert({
        where: {
          source_externalId_importJobId: {
            source: 'MyAnimeList',
            externalId: String(safeMalId),
            importJobId,
          },
        },
        create: {
          source: 'MyAnimeList',
          externalId: String(safeMalId),
          entityType: 'ANIME',
          animeId: saved.id,
          importJobId,
          rawData: malData as unknown as object,
        },
        update: { rawData: malData as unknown as object },
      });

      const importThemes = async (themes: { text: string }[] | undefined, trackType: 'OPENING' | 'ENDING') => {
        if (!themes?.length) return;
        for (let idx = 0; idx < themes.length; idx++) {
          const parsed = parseMalThemeText(themes[idx].text);
          const existingTrack = await prisma.musicTrack.findFirst({
            where: { animeId: saved.id, trackType, title: parsed.title },
          });
          if (!existingTrack) {
            await prisma.musicTrack.create({
              data: {
                animeId: saved.id,
                title: parsed.title,
                artist: parsed.artist,
                vocalist: parsed.artist,
                trackType,
                sequenceNumber: idx + 1,
                coverImageUrl: item.coverImage?.large || null,
                sourceUrl: `https://myanimelist.net/anime/${safeMalId}`,
              },
            });
          }
        }
      };

      await importThemes(malData.opening_themes, 'OPENING');
      await importThemes(malData.ending_themes, 'ENDING');
    }
  }

  return {
    created: !existing,
    updated: Boolean(existing),
    conflict: conflictFlag,
    animeId: saved.id,
  };
}

export type RunImportOptions = {
  mode: 'seasonal' | 'movies' | 'ova_ona' | 'specials' | 'continuing' | 'full_2026' | 'year' | 'delayed';
  season?: string;
  format?: string;
  maxPages?: number;
  includeRichDetails?: boolean;
  existingJobId?: string;
};

export async function runAnimeImportJob(options: RunImportOptions) {
  const maxPages = Math.max(1, Math.min(20, options.maxPages ?? 3));
  const includeRichDetails = options.includeRichDetails ?? true;

  const job = options.existingJobId
    ? await prisma.importJob.update({
        where: { id: options.existingJobId },
        data: { status: 'RUNNING' },
      })
    : await prisma.importJob.create({
        data: {
          source: isMalConfigured() ? 'AniList + MAL v2' : 'AniList GraphQL API',
          mode: options.mode,
          season: options.season || null,
          format: options.format || null,
          requestedPages: maxPages,
          pagesScanned: 0,
          sourceTotal: 0,
          importedCount: 0,
          createdCount: 0,
          updatedCount: 0,
          status: 'RUNNING',
        },
      });

  let createdCount = 0;
  let updatedCount = 0;
  let conflictCount = 0;
  let errorCount = 0;
  let pagesScanned = 0;
  let sourceTotal = 0;
  const seenIds = new Set<number>();

  try {
    const queries: Array<{
      mode: 'year' | 'continuing' | 'date_range' | 'delayed';
      season?: string;
      format?: string;
      startDateGreater?: number;
      startDateLesser?: number;
      pages: number;
    }> = [];

    if (options.mode === 'full_2026') {
      queries.push(
        { mode: 'year', season: 'WINTER', pages: Math.min(maxPages, 3) },
        { mode: 'year', season: 'SPRING', pages: Math.min(maxPages, 3) },
        { mode: 'year', season: 'SUMMER', pages: Math.min(maxPages, 3) },
        { mode: 'year', season: 'FALL', pages: Math.min(maxPages, 3) },
        { mode: 'date_range', format: 'MOVIE', startDateGreater: 20251231, startDateLesser: 20270101, pages: 2 },
        { mode: 'date_range', format: 'ONA', startDateGreater: 20251231, startDateLesser: 20270101, pages: 2 },
        { mode: 'date_range', format: 'OVA', startDateGreater: 20251231, startDateLesser: 20270101, pages: 1 },
        { mode: 'date_range', format: 'SPECIAL', startDateGreater: 20251231, startDateLesser: 20270101, pages: 1 },
        { mode: 'continuing', pages: 2 }
      );
    } else if (options.mode === 'movies') {
      queries.push({ mode: 'date_range', format: 'MOVIE', startDateGreater: 20251231, startDateLesser: 20270101, pages: maxPages });
    } else if (options.mode === 'ova_ona') {
      queries.push({ mode: 'date_range', format: 'OVA', startDateGreater: 20251231, startDateLesser: 20270101, pages: maxPages });
      queries.push({ mode: 'date_range', format: 'ONA', startDateGreater: 20251231, startDateLesser: 20270101, pages: maxPages });
    } else if (options.mode === 'specials') {
      queries.push({ mode: 'date_range', format: 'SPECIAL', startDateGreater: 20251231, startDateLesser: 20270101, pages: maxPages });
    } else if (options.mode === 'continuing') {
      queries.push({ mode: 'continuing', pages: maxPages });
    } else if (options.mode === 'delayed') {
      queries.push({ mode: 'delayed', pages: maxPages });
    } else {
      queries.push({
        mode: 'year',
        season: options.season,
        format: options.format,
        pages: maxPages,
      });
    }

    for (const q of queries) {
      for (let page = 1; page <= q.pages; page++) {
        const result = await getAnimePage({
          page,
          perPage: includeRichDetails ? 25 : 50,
          year: 2026,
          season: q.season,
          format: q.format,
          mode: q.mode,
          startDateGreater: q.startDateGreater,
          startDateLesser: q.startDateLesser,
          includeRichDetails,
        });

        pagesScanned += 1;
        sourceTotal = Math.max(sourceTotal, result.pageInfo.total);

        for (const item of result.media) {
          if (seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          try {
            const stats = await persistRichAnimeRecord(item, job.id);
            if (stats.created) createdCount++;
            if (stats.updated) updatedCount++;
            if (stats.conflict) conflictCount++;
          } catch (err) {
            errorCount++;
            logError('importer.item_failed', err, { aniListId: item.id });
          }
        }

        if (!result.pageInfo.hasNextPage) break;
        await new Promise((r) => setTimeout(r, 450));
      }
    }

    const updatedJob = await prisma.importJob.update({
      where: { id: job.id },
      data: {
        pagesScanned,
        sourceTotal,
        importedCount: seenIds.size,
        createdCount,
        updatedCount,
        conflictCount,
        errorCount,
        status: errorCount > 0 ? 'PARTIAL_FAILURE' : 'COMPLETED',
        completedAt: new Date(),
      },
    });

    await prisma.dataSource.upsert({
      where: { name: 'AniList GraphQL API' },
      create: {
        name: 'AniList GraphQL API',
        baseUrl: 'https://graphql.anilist.co',
        kind: 'GRAPHQL',
        rateLimitPerMin: 90,
        lastSyncedAt: new Date(),
      },
      update: { lastSyncedAt: new Date() },
    });

    logInfo('importer.job_completed', {
      jobId: job.id,
      importedCount: seenIds.size,
      createdCount,
      updatedCount,
      conflictCount,
    });

    return updatedJob;
  } catch (err) {
    await prisma.importJob.update({
      where: { id: job.id },
      data: {
        pagesScanned,
        sourceTotal,
        importedCount: seenIds.size,
        createdCount,
        updatedCount,
        conflictCount,
        errorCount: errorCount + 1,
        status: 'FAILED',
        errorLog: err instanceof Error ? err.message : String(err),
        completedAt: new Date(),
      },
    });
    throw err;
  }
}

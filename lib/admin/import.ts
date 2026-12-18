import { Prisma } from '@prisma/client';
import { getAnimePage, type Anime as AniListAnime } from '@/lib/anilist';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from './audit';

export interface MissingReport {
  title: number;
  coverImage: number;
  format: number;
  releaseYear: number;
  genres: number;
  synopsis: number;
}

export interface MalIdConflict {
  aniListId: number;
  malId: number;
  existingAnimeId: string;
  title: string;
}

export interface ImportFailureItem {
  aniListId: number;
  title: string;
  error: string;
}

export function buildMissingReport(media: AniListAnime[]): MissingReport {
  return {
    title: media.filter((a) => !(a.title.english || a.title.romaji)).length,
    coverImage: media.filter((a) => !(a.coverImage?.extraLarge || a.coverImage?.large)).length,
    format: media.filter((a) => !a.format).length,
    releaseYear: media.filter((a) => !a.seasonYear).length,
    genres: media.filter((a) => !a.genres?.length).length,
    synopsis: media.filter((a) => !a.description).length,
  };
}

export async function persistSingleAniListRecord(
  item: AniListAnime,
  jobId: string,
  tx: Prisma.TransactionClient
): Promise<{
  outcome: 'created' | 'updated';
  animeId: string;
  malConflict: MalIdConflict | null;
}> {
  const existing = await tx.anime.findUnique({
    where: { aniListId: item.id },
    select: {
      id: true,
      malId: true,
      verificationStatus: true,
      titleEnglish: true,
      titleRomaji: true,
      titleJapanese: true,
      synopsis: true,
      format: true,
      status: true,
      releaseYear: true,
      releaseSeason: true,
      announcedEpisodes: true,
      coverImageUrl: true,
      bannerImageUrl: true,
      averageScore: true,
    },
  });

  let safeMalId: number | null = item.idMal ?? null;
  let malConflict: MalIdConflict | null = null;
  let conflictReason: string | null = null;

  if (safeMalId !== null) {
    const malOwner = await tx.anime.findUnique({
      where: { malId: safeMalId },
      select: { id: true, aniListId: true },
    });
    if (malOwner && malOwner.aniListId !== item.id) {
      malConflict = {
        aniListId: item.id,
        malId: safeMalId,
        existingAnimeId: malOwner.id,
        title: item.title.english || item.title.romaji,
      };
      conflictReason = `MAL ID ${safeMalId} already assigned to anime ${malOwner.id}`;
      safeMalId = null;
    }
  }

  const incomingCover = item.coverImage?.extraLarge || item.coverImage?.large || null;
  const isVerified = existing?.verificationStatus === 'VERIFIED';

  // Protect manually verified metadata and never overwrite existing values with incomplete null source fields.
  const updateData: Prisma.AnimeUpdateInput = isVerified
    ? {
        malId: existing.malId ?? safeMalId ?? null,
        averageScore: item.averageScore ?? existing.averageScore ?? null,
        sourceData: item as unknown as Prisma.InputJsonValue,
      }
    : {
        malId: safeMalId ?? existing?.malId ?? null,
        titleEnglish: item.title.english ?? existing?.titleEnglish ?? null,
        titleRomaji: item.title.romaji || existing?.titleRomaji || `AniList #${item.id}`,
        titleJapanese: item.title.native ?? existing?.titleJapanese ?? null,
        synopsis: item.description ?? existing?.synopsis ?? null,
        format: item.format ?? existing?.format ?? null,
        status: item.status ?? existing?.status ?? null,
        releaseYear: item.seasonYear ?? existing?.releaseYear ?? null,
        releaseSeason: item.season ?? existing?.releaseSeason ?? null,
        announcedEpisodes: item.episodes ?? existing?.announcedEpisodes ?? null,
        coverImageUrl: incomingCover ?? existing?.coverImageUrl ?? null,
        bannerImageUrl: item.bannerImage ?? existing?.bannerImageUrl ?? null,
        averageScore: item.averageScore ?? existing?.averageScore ?? null,
        sourceData: item as unknown as Prisma.InputJsonValue,
      };

  const saved = await tx.anime.upsert({
    where: { aniListId: item.id },
    create: {
      aniListId: item.id,
      malId: safeMalId,
      titleEnglish: item.title.english ?? null,
      titleRomaji: item.title.romaji || `AniList #${item.id}`,
      titleJapanese: item.title.native ?? null,
      synopsis: item.description ?? null,
      format: item.format ?? null,
      status: item.status ?? null,
      releaseYear: item.seasonYear ?? null,
      releaseSeason: item.season ?? null,
      announcedEpisodes: item.episodes ?? null,
      coverImageUrl: incomingCover,
      bannerImageUrl: item.bannerImage ?? null,
      averageScore: item.averageScore ?? null,
      dataSource: 'AniList',
      sourceData: item as unknown as Prisma.InputJsonValue,
    },
    update: updateData,
    select: { id: true },
  });

  if (item.genres && item.genres.length > 0) {
    for (const genreName of item.genres) {
      const trimmed = genreName.trim();
      if (!trimmed) continue;
      await tx.animeGenre.upsert({
        where: {
          animeId_name_kind: {
            animeId: saved.id,
            name: trimmed,
            kind: 'GENRE',
          },
        },
        create: {
          animeId: saved.id,
          name: trimmed,
          kind: 'GENRE',
        },
        update: {},
      });
    }
  }

  // Never automatically approve imported anime; preserve existing eligibility status.
  await tx.animeEligibility.upsert({
    where: { animeId: saved.id },
    create: {
      animeId: saved.id,
      status: 'NEEDS_REVIEW',
      reason: 'Imported from AniList; 2026 eligibility requires separate administrator verification.',
    },
    update: {},
  });

  await tx.sourceRecord.upsert({
    where: {
      source_externalId_importJobId: {
        source: 'AniList',
        externalId: String(item.id),
        importJobId: jobId,
      },
    },
    create: {
      source: 'AniList',
      externalId: String(item.id),
      entityType: 'ANIME',
      animeId: saved.id,
      importJobId: jobId,
      rawData: item as unknown as Prisma.InputJsonValue,
      conflictFlag: Boolean(malConflict),
      conflictReason,
    },
    update: {
      animeId: saved.id,
      rawData: item as unknown as Prisma.InputJsonValue,
      conflictFlag: Boolean(malConflict),
      conflictReason,
    },
  });

  return {
    outcome: existing ? 'updated' : 'created',
    animeId: saved.id,
    malConflict,
  };
}

export async function runAniListImport(params: {
  season?: string;
  format?: string;
  mode: 'year' | 'continuing';
  maxPages: number;
  persist: boolean;
  year?: number;
  adminId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const year = params.year ?? 2026;
  const records = new Map<number, AniListAnime>();
  const pageSummaries: { page: number; received: number; sourceTotal: number; hasNextPage: boolean }[] = [];
  let sourceTotal = 0;
  let pagesScanned = 0;

  for (let page = 1; page <= params.maxPages; page++) {
    const result = await getAnimePage({
      page,
      perPage: 50,
      year,
      season: params.season,
      format: params.format,
      mode: params.mode,
    });
    sourceTotal = result.pageInfo.total;
    pagesScanned++;
    for (const anime of result.media) {
      records.set(anime.id, anime);
    }
    pageSummaries.push({
      page,
      received: result.media.length,
      sourceTotal,
      hasNextPage: result.pageInfo.hasNextPage,
    });
    if (!result.pageInfo.hasNextPage) break;
    if (page < params.maxPages) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  const media = [...records.values()];
  const missing = buildMissingReport(media);
  const formatCounts: Record<string, number> = {};
  for (const anime of media) {
    formatCounts[anime.format || 'UNKNOWN'] = (formatCounts[anime.format || 'UNKNOWN'] || 0) + 1;
  }

  let persistence = 'PREVIEW_ONLY';
  let importJobId: string | null = null;
  let createdCount = 0;
  let updatedCount = 0;
  let conflictCount = 0;
  let errorCount = 0;
  const malIdConflicts: MalIdConflict[] = [];
  const failures: ImportFailureItem[] = [];

  if (params.persist) {
    const job = await prisma.importJob.create({
      data: {
        source: 'AniList GraphQL API',
        mode: params.mode,
        season: params.season || null,
        format: params.format || null,
        requestedPages: params.maxPages,
        pagesScanned,
        sourceTotal,
        importedCount: media.length,
        createdCount: 0,
        updatedCount: 0,
        conflictCount: 0,
        errorCount: 0,
        status: 'RUNNING',
        missingReport: missing as unknown as Prisma.InputJsonValue,
        triggeredBy: params.adminId ?? null,
      },
    });
    importJobId = job.id;

    for (const item of media) {
      try {
        const res = await prisma.$transaction(
          (tx) => persistSingleAniListRecord(item, job.id, tx),
          { maxWait: 10000, timeout: 25000 }
        );
        if (res.outcome === 'created') createdCount++;
        else updatedCount++;
        if (res.malConflict) {
          conflictCount++;
          malIdConflicts.push(res.malConflict);
        }
      } catch (itemError) {
        errorCount++;
        const message = itemError instanceof Error ? itemError.message : 'Unknown persistence error';
        failures.push({
          aniListId: item.id,
          title: item.title.english || item.title.romaji,
          error: message,
        });
        await prisma.sourceRecord
          .upsert({
            where: {
              source_externalId_importJobId: {
                source: 'AniList',
                externalId: String(item.id),
                importJobId: job.id,
              },
            },
            create: {
              source: 'AniList',
              externalId: String(item.id),
              entityType: 'ANIME',
              animeId: null,
              importJobId: job.id,
              rawData: item as unknown as Prisma.InputJsonValue,
              conflictFlag: true,
              conflictReason: `IMPORT_ERROR: ${message}`,
            },
            update: {
              conflictFlag: true,
              conflictReason: `IMPORT_ERROR: ${message}`,
            },
          })
          .catch(() => {});
      }
    }

    const finalStatus =
      errorCount === 0
        ? 'COMPLETED'
        : createdCount + updatedCount > 0
          ? 'PARTIAL_FAILURE'
          : 'FAILED';

    await prisma.importJob.update({
      where: { id: job.id },
      data: {
        createdCount,
        updatedCount,
        conflictCount,
        errorCount,
        status: finalStatus,
        errorLog: failures.length > 0 ? JSON.stringify(failures) : null,
        completedAt: new Date(),
      },
    });

    if (params.adminId) {
      await recordAuditLog({
        adminId: params.adminId,
        action: 'IMPORT_RUN',
        entityType: 'IMPORT_JOB',
        entityId: job.id,
        summary: `AniList import (${params.mode}${params.season ? ` / ${params.season}` : ''}${params.format ? ` / ${params.format}` : ''}): ${createdCount} created, ${updatedCount} updated, ${conflictCount} MAL conflicts, ${errorCount} errors.`,
        after: {
          importJobId: job.id,
          status: finalStatus,
          createdCount,
          updatedCount,
          conflictCount,
          errorCount,
        },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
    }

    persistence = 'SAVED_TO_POSTGRESQL';
  }

  return {
    scannedAt: new Date().toISOString(),
    source: 'AniList GraphQL API',
    scope: {
      year: params.mode === 'continuing' ? null : year,
      season: params.season || null,
      format: params.format || null,
      mode: params.mode,
    },
    pagesScanned,
    sourceTotal,
    uniqueRecords: media.length,
    hasMore: pageSummaries.at(-1)?.hasNextPage ?? false,
    pageSummaries,
    missing,
    formatCounts,
    records: media,
    persistence,
    importJobId,
    createdCount,
    updatedCount,
    malIdConflictCount: conflictCount,
    malIdConflicts,
    errorCount,
    failures,
    note: params.persist
      ? 'Records and raw AniList source snapshots were saved. Verified fields were preserved, and new anime start as NEEDS_REVIEW.'
      : 'Preview only. Select Save imported records to PostgreSQL to persist these records.',
  };
}

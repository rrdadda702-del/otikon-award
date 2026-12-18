import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from './audit';

const execFileAsync = promisify(execFile);

const BACKUP_SCHEMA_VERSION = 'otikon-backup-v1';

export function getPrivateBackupDir(): string {
  const configured = process.env.BACKUP_DIR;
  if (configured && configured.trim()) {
    return path.resolve(configured.trim());
  }
  return path.resolve(process.cwd(), 'storage', 'backups');
}

export function resolveSafeBackupFile(filename: string): string {
  const dir = getPrivateBackupDir();
  const base = path.basename(filename);
  if (base !== filename || base.includes('..') || !/^[a-zA-Z0-9._-]+$/.test(base)) {
    throw new Error('Invalid backup filename.');
  }
  return path.join(dir, base);
}

async function ensureBackupDir(): Promise<string> {
  const dir = getPrivateBackupDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function findPgDumpBinary(): Promise<string | null> {
  const candidates = [
    process.env.PG_DUMP_PATH,
    'pg_dump',
    'C:\\Program Files\\PostgreSQL\\19\\bin\\pg_dump.exe',
    'C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe',
    'C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe',
  ].filter((c): c is string => Boolean(c));

  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['--version'], { timeout: 5000 });
      return bin;
    } catch {
      // try next candidate
    }
  }
  return null;
}

export interface BackupSnapshotPayload {
  schemaVersion: string;
  createdAt: string;
  backupType: string;
  tables: {
    users: unknown[];
    userProfiles: unknown[];
    anime: unknown[];
    animeAlternativeTitles: unknown[];
    animeGenres: unknown[];
    animeSeasons: unknown[];
    animeRelations: unknown[];
    animeEligibility: unknown[];
    eligibilityHistory: unknown[];
    characters: unknown[];
    animeCharacters: unknown[];
    voiceActors: unknown[];
    characterVoiceActors: unknown[];
    studios: unknown[];
    animeStudios: unknown[];
    staff: unknown[];
    animeStaff: unknown[];
    episodes: unknown[];
    musicTracks: unknown[];
    musicEpisodeRanges: unknown[];
    awardEditions: unknown[];
    awardCategories: unknown[];
    nominations: unknown[];
    nominationSuggestions: unknown[];
    votes: unknown[];
    voteAuditLogs: unknown[];
    resultsSnapshots: unknown[];
    dataSources: unknown[];
    importJobs: unknown[];
    sourceRecords: unknown[];
    adminAuditLogs: unknown[];
    notifications: unknown[];
    siteSettings: unknown[];
  };
}

export async function createDatabaseBackup(params: {
  backupType?: 'MANUAL' | 'SCHEDULED' | 'PRE_RESTORE';
  createdBy?: string | null;
  includePgDump?: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const backupType = params.backupType || 'MANUAL';
  const dir = await ensureBackupDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  const filename = `otikon-backup-${stamp}-${randomSuffix}.json`;
  const filePath = path.join(dir, filename);

  const pending = await prisma.databaseBackup.create({
    data: {
      filename,
      backupType,
      format: 'JSON_SNAPSHOT',
      status: 'PENDING',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      createdBy: params.createdBy ?? null,
    },
  });

  try {
    const [
      users,
      userProfiles,
      anime,
      animeAlternativeTitles,
      animeGenres,
      animeSeasons,
      animeRelations,
      animeEligibility,
      eligibilityHistory,
      characters,
      animeCharacters,
      voiceActors,
      characterVoiceActors,
      studios,
      animeStudios,
      staff,
      animeStaff,
      episodes,
      musicTracks,
      musicEpisodeRanges,
      awardEditions,
      awardCategories,
      nominations,
      nominationSuggestions,
      votes,
      voteAuditLogs,
      resultsSnapshots,
      dataSources,
      importJobs,
      sourceRecords,
      adminAuditLogs,
      notifications,
      siteSettings,
    ] = await Promise.all([
      prisma.user.findMany(),
      prisma.userProfile.findMany(),
      prisma.anime.findMany(),
      prisma.animeAlternativeTitle.findMany(),
      prisma.animeGenre.findMany(),
      prisma.animeSeason.findMany(),
      prisma.animeRelation.findMany(),
      prisma.animeEligibility.findMany(),
      prisma.eligibilityHistory.findMany(),
      prisma.character.findMany(),
      prisma.animeCharacter.findMany(),
      prisma.voiceActor.findMany(),
      prisma.characterVoiceActor.findMany(),
      prisma.studio.findMany(),
      prisma.animeStudio.findMany(),
      prisma.staff.findMany(),
      prisma.animeStaff.findMany(),
      prisma.episode.findMany(),
      prisma.musicTrack.findMany(),
      prisma.musicEpisodeRange.findMany(),
      prisma.awardEdition.findMany(),
      prisma.awardCategory.findMany(),
      prisma.nomination.findMany(),
      prisma.nominationSuggestion.findMany(),
      prisma.vote.findMany(),
      prisma.voteAuditLog.findMany(),
      prisma.resultsSnapshot.findMany(),
      prisma.dataSource.findMany(),
      prisma.importJob.findMany(),
      prisma.sourceRecord.findMany(),
      prisma.adminAuditLog.findMany(),
      prisma.notification.findMany(),
      prisma.siteSetting.findMany(),
    ]);

    const payload: BackupSnapshotPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
      backupType,
      tables: {
        users,
        userProfiles,
        anime,
        animeAlternativeTitles,
        animeGenres,
        animeSeasons,
        animeRelations,
        animeEligibility,
        eligibilityHistory,
        characters,
        animeCharacters,
        voiceActors,
        characterVoiceActors,
        studios,
        animeStudios,
        staff,
        animeStaff,
        episodes,
        musicTracks,
        musicEpisodeRanges,
        awardEditions,
        awardCategories,
        nominations,
        nominationSuggestions,
        votes,
        voteAuditLogs,
        resultsSnapshots,
        dataSources,
        importJobs,
        sourceRecords,
        adminAuditLogs,
        notifications,
        siteSettings,
      },
    };

    const jsonText = JSON.stringify(payload);
    const checksumSha256 = crypto.createHash('sha256').update(jsonText, 'utf8').digest('hex');
    await fs.writeFile(filePath, jsonText, 'utf8');
    const stat = await fs.stat(filePath);

    let pgDumpGenerated = false;
    if (params.includePgDump !== false && process.env.DATABASE_URL) {
      const pgDumpBin = await findPgDumpBinary();
      if (pgDumpBin) {
        const sqlPath = path.join(dir, filename.replace(/\.json$/, '.sql'));
        try {
          await execFileAsync(pgDumpBin, [process.env.DATABASE_URL, '--no-owner', '--no-privileges', '-f', sqlPath], {
            timeout: 60000,
          });
          pgDumpGenerated = true;
        } catch {
          // Non-fatal: JSON snapshot remains complete and verified.
        }
      }
    }

    const tableCounts: Record<string, number> = {};
    for (const [key, rows] of Object.entries(payload.tables)) {
      tableCounts[key] = Array.isArray(rows) ? rows.length : 0;
    }

    const completed = await prisma.databaseBackup.update({
      where: { id: pending.id },
      data: {
        status: 'VERIFIED',
        sizeBytes: stat.size,
        checksumSha256,
        tableCounts: { ...tableCounts, pgDumpGenerated } as Prisma.InputJsonValue,
        verifiedAt: new Date(),
      },
    });

    if (params.createdBy) {
      await recordAuditLog({
        adminId: params.createdBy,
        action: 'BACKUP_CREATE',
        entityType: 'DATABASE_BACKUP',
        entityId: completed.id,
        summary: `Created ${backupType} backup ${completed.filename} (${stat.size} bytes).`,
        after: {
          backupId: completed.id,
          checksumSha256,
          sizeBytes: stat.size,
          pgDumpGenerated,
        },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
    }

    return completed;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Backup creation failed.';
    await prisma.databaseBackup.update({
      where: { id: pending.id },
      data: { status: 'FAILED', errorMessage: message },
    });
    if (params.createdBy) {
      await recordAuditLog({
        adminId: params.createdBy,
        action: 'BACKUP_FAILED',
        entityType: 'DATABASE_BACKUP',
        entityId: pending.id,
        summary: `Backup failed: ${message}`,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
    }
    throw error;
  }
}

export async function verifyDatabaseBackup(params: {
  backupId: string;
  adminId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const backup = await prisma.databaseBackup.findUnique({ where: { id: params.backupId } });
  if (!backup) throw new Error('Backup record not found.');
  if (!backup.checksumSha256) throw new Error('Backup has no recorded SHA-256 checksum.');

  const filePath = resolveSafeBackupFile(backup.filename);
  const raw = await fs.readFile(filePath, 'utf8');
  const actualHash = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');

  if (actualHash !== backup.checksumSha256) {
    await prisma.databaseBackup.update({
      where: { id: backup.id },
      data: {
        status: 'FAILED',
        errorMessage: 'Integrity verification failed: SHA-256 checksum mismatch.',
      },
    });
    throw new Error('Integrity verification failed: SHA-256 checksum mismatch.');
  }

  const parsed = JSON.parse(raw) as BackupSnapshotPayload;
  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION || !parsed.tables || !Array.isArray(parsed.tables.anime)) {
    throw new Error('Backup file failed structural schema validation.');
  }

  const updated = await prisma.databaseBackup.update({
    where: { id: backup.id },
    data: {
      status: backup.restoredAt ? 'RESTORED' : 'VERIFIED',
      verifiedAt: new Date(),
      errorMessage: null,
    },
  });

  if (params.adminId) {
    await recordAuditLog({
      adminId: params.adminId,
      action: 'BACKUP_VERIFY',
      entityType: 'DATABASE_BACKUP',
      entityId: backup.id,
      summary: `Verified backup ${backup.filename} SHA-256 checksum.`,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  return { backup: updated, payload: parsed };
}

export async function restoreDatabaseBackup(params: {
  backupId: string;
  adminId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  // Always verify integrity immediately prior to restore.
  const { backup, payload } = await verifyDatabaseBackup({
    backupId: params.backupId,
  });

  // Always create a safety backup before performing a destructive restore.
  const preRestore = await createDatabaseBackup({
    backupType: 'PRE_RESTORE',
    createdBy: params.adminId,
    includePgDump: false,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const t = payload.tables;

  await prisma.$transaction(async (tx) => {
    // Delete in reverse foreign-key order
    await tx.resultsSnapshot.deleteMany();
    await tx.voteAuditLog.deleteMany();
    await tx.vote.deleteMany();
    await tx.nominationSuggestion.deleteMany();
    await tx.nomination.deleteMany();
    await tx.awardCategory.deleteMany();
    await tx.awardEdition.deleteMany();
    await tx.sourceRecord.deleteMany();
    await tx.importJob.deleteMany();
    await tx.musicEpisodeRange.deleteMany();
    await tx.musicTrack.deleteMany();
    await tx.episode.deleteMany();
    await tx.animeStaff.deleteMany();
    await tx.staff.deleteMany();
    await tx.animeStudio.deleteMany();
    await tx.studio.deleteMany();
    await tx.characterVoiceActor.deleteMany();
    await tx.voiceActor.deleteMany();
    await tx.animeCharacter.deleteMany();
    await tx.character.deleteMany();
    await tx.eligibilityHistory.deleteMany();
    await tx.animeEligibility.deleteMany();
    await tx.animeRelation.deleteMany();
    await tx.animeSeason.deleteMany();
    await tx.animeGenre.deleteMany();
    await tx.animeAlternativeTitle.deleteMany();
    await tx.anime.deleteMany();
    await tx.notification.deleteMany();
    await tx.dataSource.deleteMany();
    await tx.siteSetting.deleteMany();

    // Restore core tables (preserve current admin sessions/users safely by upserting users)
    for (const row of t.users as Prisma.UserCreateManyInput[]) {
      await tx.user.upsert({
        where: { id: row.id! },
        create: row,
        update: {
          username: row.username,
          email: row.email,
          role: row.role,
          suspendedAt: row.suspendedAt,
          deletedAt: row.deletedAt,
        },
      });
    }
    if (t.userProfiles.length) {
      await tx.userProfile.createMany({ data: t.userProfiles as Prisma.UserProfileCreateManyInput[], skipDuplicates: true });
    }
    if (t.anime.length) {
      await tx.anime.createMany({ data: t.anime as Prisma.AnimeCreateManyInput[] });
    }
    if (t.animeAlternativeTitles.length) {
      await tx.animeAlternativeTitle.createMany({ data: t.animeAlternativeTitles as Prisma.AnimeAlternativeTitleCreateManyInput[] });
    }
    if (t.animeGenres.length) {
      await tx.animeGenre.createMany({ data: t.animeGenres as Prisma.AnimeGenreCreateManyInput[] });
    }
    if (t.animeSeasons.length) {
      await tx.animeSeason.createMany({ data: t.animeSeasons as Prisma.AnimeSeasonCreateManyInput[] });
    }
    if (t.animeRelations.length) {
      await tx.animeRelation.createMany({ data: t.animeRelations as Prisma.AnimeRelationCreateManyInput[] });
    }
    if (t.animeEligibility.length) {
      await tx.animeEligibility.createMany({ data: t.animeEligibility as Prisma.AnimeEligibilityCreateManyInput[] });
    }
    if (t.eligibilityHistory?.length) {
      await tx.eligibilityHistory.createMany({ data: t.eligibilityHistory as Prisma.EligibilityHistoryCreateManyInput[] });
    }
    if (t.characters.length) {
      await tx.character.createMany({ data: t.characters as Prisma.CharacterCreateManyInput[] });
    }
    if (t.animeCharacters.length) {
      await tx.animeCharacter.createMany({ data: t.animeCharacters as Prisma.AnimeCharacterCreateManyInput[] });
    }
    if (t.voiceActors.length) {
      await tx.voiceActor.createMany({ data: t.voiceActors as Prisma.VoiceActorCreateManyInput[] });
    }
    if (t.characterVoiceActors.length) {
      await tx.characterVoiceActor.createMany({ data: t.characterVoiceActors as Prisma.CharacterVoiceActorCreateManyInput[] });
    }
    if (t.studios.length) {
      await tx.studio.createMany({ data: t.studios as Prisma.StudioCreateManyInput[] });
    }
    if (t.animeStudios.length) {
      await tx.animeStudio.createMany({ data: t.animeStudios as Prisma.AnimeStudioCreateManyInput[] });
    }
    if (t.staff.length) {
      await tx.staff.createMany({ data: t.staff as Prisma.StaffCreateManyInput[] });
    }
    if (t.animeStaff.length) {
      await tx.animeStaff.createMany({ data: t.animeStaff as Prisma.AnimeStaffCreateManyInput[] });
    }
    if (t.episodes.length) {
      await tx.episode.createMany({ data: t.episodes as Prisma.EpisodeCreateManyInput[] });
    }
    if (t.musicTracks.length) {
      await tx.musicTrack.createMany({ data: t.musicTracks as Prisma.MusicTrackCreateManyInput[] });
    }
    if (t.musicEpisodeRanges.length) {
      await tx.musicEpisodeRange.createMany({ data: t.musicEpisodeRanges as Prisma.MusicEpisodeRangeCreateManyInput[] });
    }
    if (t.awardEditions.length) {
      await tx.awardEdition.createMany({ data: t.awardEditions as Prisma.AwardEditionCreateManyInput[] });
    }
    if (t.awardCategories.length) {
      await tx.awardCategory.createMany({ data: t.awardCategories as Prisma.AwardCategoryCreateManyInput[] });
    }
    if (t.nominations.length) {
      await tx.nomination.createMany({ data: t.nominations as Prisma.NominationCreateManyInput[] });
    }
    if (t.nominationSuggestions.length) {
      await tx.nominationSuggestion.createMany({ data: t.nominationSuggestions as Prisma.NominationSuggestionCreateManyInput[] });
    }
    if (t.votes.length) {
      await tx.vote.createMany({ data: t.votes as Prisma.VoteCreateManyInput[] });
    }
    if (t.voteAuditLogs.length) {
      await tx.voteAuditLog.createMany({ data: t.voteAuditLogs as Prisma.VoteAuditLogCreateManyInput[] });
    }
    if (t.resultsSnapshots.length) {
      await tx.resultsSnapshot.createMany({ data: t.resultsSnapshots as Prisma.ResultsSnapshotCreateManyInput[] });
    }
    if (t.dataSources.length) {
      await tx.dataSource.createMany({ data: t.dataSources as Prisma.DataSourceCreateManyInput[] });
    }
    if (t.importJobs.length) {
      await tx.importJob.createMany({ data: t.importJobs as Prisma.ImportJobCreateManyInput[] });
    }
    if (t.sourceRecords.length) {
      await tx.sourceRecord.createMany({ data: t.sourceRecords as Prisma.SourceRecordCreateManyInput[] });
    }
    if (t.notifications.length) {
      await tx.notification.createMany({ data: t.notifications as Prisma.NotificationCreateManyInput[] });
    }
    if (t.siteSettings.length) {
      await tx.siteSetting.createMany({ data: t.siteSettings as Prisma.SiteSettingCreateManyInput[] });
    }

    await tx.databaseBackup.update({
      where: { id: backup.id },
      data: { status: 'RESTORED', restoredAt: new Date() },
    });

    await recordAuditLog(
      {
        adminId: params.adminId,
        action: 'BACKUP_RESTORE',
        entityType: 'DATABASE_BACKUP',
        entityId: backup.id,
        summary: `Restored verified backup ${backup.filename}. Pre-restore safety snapshot: ${preRestore.filename}.`,
        after: { restoredBackupId: backup.id, preRestoreBackupId: preRestore.id },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx
    );
  });

  return { restored: backup, preRestoreBackup: preRestore };
}

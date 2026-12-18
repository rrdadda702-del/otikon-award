import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { authenticateAdminLogin, hashPassword } from '@/lib/admin/auth';
import { applyEligibilityDecision } from '@/lib/admin/eligibility';
import { persistSingleAniListRecord } from '@/lib/admin/import';
import {
  createDatabaseBackup,
  getPrivateBackupDir,
  resolveSafeBackupFile,
  verifyDatabaseBackup,
} from '@/lib/admin/backup';

const tag = `admintest_${Date.now()}`;
let testAdminId: string | null = null;
let testAnimeAId: string | null = null;
let testAnimeBId: string | null = null;
let testJobId: string | null = null;
let testBackupId: string | null = null;
let testBackupFilename: string | null = null;

afterAll(async () => {
  if (testBackupId) {
    await prisma.databaseBackup.deleteMany({ where: { id: testBackupId } });
  }
  if (testBackupFilename) {
    await fs.unlink(resolveSafeBackupFile(testBackupFilename)).catch(() => {});
    await fs
      .unlink(path.join(getPrivateBackupDir(), testBackupFilename.replace(/\.json$/, '.sql')))
      .catch(() => {});
  }
  if (testJobId) {
    await prisma.sourceRecord.deleteMany({ where: { importJobId: testJobId } });
    await prisma.importJob.deleteMany({ where: { id: testJobId } });
  }
  if (testAnimeAId) {
    await prisma.anime.deleteMany({ where: { id: testAnimeAId } });
  }
  if (testAnimeBId) {
    await prisma.anime.deleteMany({ where: { id: testAnimeBId } });
  }
  if (testAdminId) {
    await prisma.adminAuditLog.deleteMany({ where: { adminId: testAdminId } });
    await prisma.userSession.deleteMany({ where: { userId: testAdminId } });
    await prisma.user.deleteMany({ where: { id: testAdminId } });
  }
  await prisma.loginAttempt.deleteMany({
    where: { identifier: { contains: tag } },
  });
  await prisma.$disconnect();
});

describe('OTIKON Admin System PostgreSQL Integration', () => {
  it('authenticates admin, records login audit log, and blocks bad password', async () => {
    const admin = await prisma.user.create({
      data: {
        username: tag,
        email: `${tag}@admin.local`,
        passwordHash: await hashPassword('AdminStrongPass2026!'),
        role: 'ADMIN',
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
      },
    });
    testAdminId = admin.id;

    const bad = await authenticateAdminLogin({
      identifier: admin.email,
      password: 'WrongPassword!',
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.status).toBe(401);

    const good = await authenticateAdminLogin({
      identifier: admin.email,
      password: 'AdminStrongPass2026!',
    });
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.user.role).toBe('ADMIN');
      expect(good.rawToken.length).toBeGreaterThanOrEqual(32);
    }

    const audit = await prisma.adminAuditLog.findFirst({
      where: { adminId: admin.id, action: 'ADMIN_LOGIN' },
    });
    expect(audit).not.toBeNull();
  });

  it('records eligibility decision, history, and audit log atomically', async () => {
    expect(testAdminId).not.toBeNull();
    const aniId = 900_000_000 + Math.floor(Math.random() * 900_000);
    const anime = await prisma.anime.create({
      data: {
        aniListId: aniId,
        titleRomaji: `${tag} Anime`,
        titleEnglish: `${tag} English`,
        verificationStatus: 'VERIFIED',
        coverImageUrl: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/default.jpg',
      },
    });
    testAnimeAId = anime.id;

    const res = await applyEligibilityDecision({
      animeIds: [anime.id],
      status: 'APPROVED',
      reason: 'Verified 2026 release in test',
      has2026Premiere: true,
      has2026Episodes: true,
      adminId: testAdminId!,
    });
    expect(res.updatedCount).toBe(1);

    const history = await prisma.eligibilityHistory.findMany({
      where: { animeId: anime.id },
    });
    expect(history).toHaveLength(1);
    expect(history[0].newStatus).toBe('ELIGIBLE');
    expect(history[0].reviewedBy).toBe(testAdminId);
  });

  it('protects VERIFIED fields and flags MAL ID conflicts during import', async () => {
    expect(testAnimeAId).not.toBeNull();
    const aniIdA = (await prisma.anime.findUnique({ where: { id: testAnimeAId! } }))!.aniListId!;
    const uniqueMal = 800_000_000 + Math.floor(Math.random() * 900_000);
    await prisma.anime.update({
      where: { id: testAnimeAId! },
      data: { malId: uniqueMal },
    });

    const job = await prisma.importJob.create({
      data: {
        source: 'AniList GraphQL API',
        mode: 'year',
        requestedPages: 1,
        pagesScanned: 1,
        sourceTotal: 2,
        importedCount: 2,
        createdCount: 1,
        updatedCount: 1,
        status: 'RUNNING',
      },
    });
    testJobId = job.id;

    // Update VERIFIED anime with incomplete null English title -> must preserve VERIFIED English title
    await prisma.$transaction(
      (tx) =>
        persistSingleAniListRecord(
          {
            id: aniIdA,
            idMal: uniqueMal,
            title: { english: null, romaji: 'Overwritten Romaji Should Not Apply', native: null },
            description: null,
            format: 'OVA',
            genres: ['Action'],
            coverImage: {},
          },
          job.id,
          tx
        ),
      { maxWait: 10000, timeout: 25000 }
    );

    const preserved = await prisma.anime.findUnique({ where: { id: testAnimeAId! } });
    expect(preserved?.titleEnglish).toBe(`${tag} English`);
    expect(preserved?.titleRomaji).toBe(`${tag} Anime`);

    // Create second anime claiming same MAL ID -> must flag conflict and leave malId null
    const aniIdB = aniIdA + 1;
    const second = await prisma.$transaction(
      (tx) =>
        persistSingleAniListRecord(
          {
            id: aniIdB,
            idMal: uniqueMal,
            title: { english: `${tag} Second`, romaji: `${tag} Second`, native: null },
            genres: ['Drama'],
            coverImage: { large: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/second.jpg' },
          },
          job.id,
          tx
        ),
      { maxWait: 10000, timeout: 25000 }
    );
    testAnimeBId = second.animeId;
    expect(second.malConflict).not.toBeNull();

    const secondRow = await prisma.anime.findUnique({ where: { id: second.animeId } });
    expect(secondRow?.malId).toBeNull();
  });

  it(
    'creates a private backup and verifies its SHA-256 integrity',
    async () => {
      const backup = await createDatabaseBackup({
        backupType: 'MANUAL',
        createdBy: testAdminId,
        includePgDump: false,
      });
      testBackupId = backup.id;
      testBackupFilename = backup.filename;

      expect(backup.status).toBe('VERIFIED');
      expect(backup.checksumSha256).toHaveLength(64);
      expect(backup.sizeBytes).toBeGreaterThan(100);

      const verified = await verifyDatabaseBackup({
        backupId: backup.id,
        adminId: testAdminId!,
      });
      expect(verified.backup.status).toBe('VERIFIED');
    },
    120_000
  );
});

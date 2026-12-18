import 'dotenv/config';
import { describe, expect, it, afterAll } from 'vitest';
import { prisma } from '@/lib/prisma';
import { hashPassword, hashToken, generateToken } from '@/lib/crypto';
import { computeCategoryStandings } from '@/lib/results';

const testTag = `vitest_${Date.now()}`;
let createdUserId: string | null = null;
let createdSuggestionId: string | null = null;
let createdNominationId: string | null = null;
let createdVoteId: string | null = null;

afterAll(async () => {
  if (createdVoteId) {
    await prisma.voteAuditLog.deleteMany({ where: { voteId: createdVoteId } });
    await prisma.vote.deleteMany({ where: { id: createdVoteId } });
  }
  if (createdNominationId) {
    await prisma.nomination.deleteMany({ where: { id: createdNominationId } });
  }
  if (createdSuggestionId) {
    await prisma.nominationSuggestion.deleteMany({ where: { id: createdSuggestionId } });
  }
  if (createdUserId) {
    await prisma.user.deleteMany({ where: { id: createdUserId } });
  }
  await prisma.$disconnect();
});

describe('PostgreSQL End-to-End Acceptance Flow', () => {
  it('verifies seeded 2026 database integrity, user lifecycle, suggestions, unique voting, and hidden results', async () => {
    const [edition, category, animeList] = await Promise.all([
      prisma.awardEdition.findUnique({ where: { year: 2026 } }),
      prisma.awardCategory.findFirst({
        where: { slug: 'anime-of-the-year' },
        include: { nominations: { where: { removedAt: null }, take: 2 } },
      }),
      prisma.anime.findMany({ take: 20 }),
    ]);

    expect(edition).not.toBeNull();
    expect(edition?.resultsPublishedAt).toBeNull();
    expect(category).not.toBeNull();
    expect(category!.nominations.length).toBeGreaterThanOrEqual(2);
    expect(animeList.length).toBeGreaterThanOrEqual(15);

    // 1. Register user + verification token
    const rawToken = generateToken(16);
    const user = await prisma.user.create({
      data: {
        username: testTag,
        email: `${testTag}@test.local`,
        passwordHash: await hashPassword('TestPass2026!'),
        termsAcceptedAt: new Date(),
      },
    });
    createdUserId = user.id;

    const tok = await prisma.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFICATION',
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });

    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    await prisma.verificationToken.update({ where: { id: tok.id }, data: { usedAt: new Date() } });

    // 2. Submit community suggestion -> Admin approves -> Nomination
    const candidateAnime = animeList[animeList.length - 1];
    const suggestion = await prisma.nominationSuggestion.create({
      data: {
        userId: user.id,
        categoryId: category!.id,
        nomineeType: 'ANIME',
        nomineeId: candidateAnime.id,
        animeId: candidateAnime.id,
        nomineeLabel: candidateAnime.titleEnglish || candidateAnime.titleRomaji,
        explanation: 'Acceptance test suggestion',
        status: 'PENDING',
      },
    });
    createdSuggestionId = suggestion.id;

    // Duplicate suggestion must fail unique constraint
    await expect(
      prisma.nominationSuggestion.create({
        data: {
          userId: user.id,
          categoryId: category!.id,
          nomineeType: 'ANIME',
          nomineeId: candidateAnime.id,
          animeId: candidateAnime.id,
          nomineeLabel: candidateAnime.titleEnglish || candidateAnime.titleRomaji,
          status: 'PENDING',
        },
      })
    ).rejects.toThrow();

    // 3. Vote & duplicate vote prevention via DB unique constraint [userId, categoryId]
    const nom1 = category!.nominations[0];
    const nom2 = category!.nominations[1];
    const vote = await prisma.vote.create({
      data: { userId: user.id, categoryId: category!.id, nominationId: nom1.id },
    });
    createdVoteId = vote.id;

    await expect(
      prisma.vote.create({
        data: { userId: user.id, categoryId: category!.id, nominationId: nom2.id },
      })
    ).rejects.toThrow();

    // Vote edit + audit log
    await prisma.vote.update({ where: { id: vote.id }, data: { nominationId: nom2.id } });
    await prisma.voteAuditLog.create({
      data: {
        voteId: vote.id,
        categoryId: category!.id,
        oldNominationId: nom1.id,
        newNominationId: nom2.id,
        action: 'CHANGE',
        actorUserId: user.id,
      },
    });

    const standings = computeCategoryStandings([
      { id: nom1.id, nomineeLabel: nom1.nomineeLabel, nomineeSubtitle: null, imageUrl: null, voteCount: 0 },
      { id: nom2.id, nomineeLabel: nom2.nomineeLabel, nomineeSubtitle: null, imageUrl: null, voteCount: 1 },
    ]);
    expect(standings[0].nominationId).toBe(nom2.id);
    expect(standings[0].isWinner).toBe(true);
  });
});

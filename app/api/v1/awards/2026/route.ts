import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getVotingStatus } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const status = await getVotingStatus();
  const [categoryCount, nominationCount, verifiedUsers] = await Promise.all([
    prisma.awardCategory.count({ where: { editionId: status.edition.id, active: true } }),
    prisma.nomination.count({ where: { category: { editionId: status.edition.id, active: true }, removedAt: null } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null }, deletedAt: null, suspendedAt: null } }),
  ]);

  return NextResponse.json({
    edition: {
      id: status.edition.id,
      year: status.edition.year,
      name: status.edition.name,
      eligibilityStart: status.edition.eligibilityStart,
      eligibilityEnd: status.edition.eligibilityEnd,
      votingOpensAt: status.edition.votingOpensAt,
      votingClosesAt: status.edition.votingClosesAt,
      resultsPublishedAt: status.edition.resultsPublishedAt,
    },
    voting: {
      isOpen: status.isOpen,
      isBeforeOpen: status.isBeforeOpen,
      isAfterDeadline: status.isAfterDeadline,
      isManuallyClosed: status.isManuallyClosed,
      isPublished: status.isPublished,
    },
    stats: {
      categoryCount,
      nominationCount,
      verifiedUsers,
    },
  });
}

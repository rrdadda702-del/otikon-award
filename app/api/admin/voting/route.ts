import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasPermission, requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { votingConfigSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

function computeVotingOpenState(edition: {
  votingOpensAt: Date | null;
  votingClosesAt: Date;
  votingManuallyClosed: boolean;
}) {
  const now = new Date();
  if (edition.votingManuallyClosed) return { isOpen: false, reason: 'MANUALLY_CLOSED' };
  if (!edition.votingOpensAt) return { isOpen: false, reason: 'NOT_OPENED_YET' };
  if (now < edition.votingOpensAt) return { isOpen: false, reason: 'SCHEDULED_FUTURE' };
  if (now > edition.votingClosesAt) return { isOpen: false, reason: 'DEADLINE_PASSED' };
  return { isOpen: true, reason: 'OPEN' };
}

export async function GET() {
  const guard = await requireAdminApi('voting:read');
  if (guard.errorResponse) return guard.errorResponse;

  const [editions, totalVotes, uniqueVotersGroup, categories, recentVoteLogs, adminVotingLogs] =
    await Promise.all([
      prisma.awardEdition.findMany({ orderBy: { year: 'desc' } }),
      prisma.vote.count(),
      prisma.vote.groupBy({ by: ['userId'] }),
      prisma.awardCategory.findMany({
        orderBy: [{ sortOrder: 'asc' }],
        include: {
          nominations: {
            where: { removedAt: null },
            include: {
              anime: {
                select: {
                  id: true,
                  titleEnglish: true,
                  titleRomaji: true,
                  coverImageUrl: true,
                },
              },
              _count: { select: { votes: true } },
            },
          },
          _count: { select: { votes: true } },
        },
      }),
      prisma.voteAuditLog.findMany({
        orderBy: { changedAt: 'desc' },
        take: 30,
        select: {
          id: true,
          voteId: true,
          categoryId: true,
          action: true,
          changedAt: true,
          actor: { select: { username: true } },
        },
      }),
      prisma.adminAuditLog.findMany({
        where: {
          entityType: { in: ['VOTING_CONFIG', 'RESULTS_PUBLICATION', 'AWARD_EDITION'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

  // Aggregate anime-wise vote totals across all categories
  const animeVotesMap = new Map<
    string,
    {
      animeId: string;
      title: string;
      coverImageUrl: string | null;
      totalVotes: number;
      nominationCount: number;
    }
  >();

  const categoryResults = categories.map((cat) => {
    const totalCatVotes = cat.nominations.reduce((s, n) => s + n._count.votes, 0);
    const nominees = [...cat.nominations]
      .sort((a, b) => b._count.votes - a._count.votes)
      .map((nom, idx) => {
        if (nom.anime) {
          const existing = animeVotesMap.get(nom.anime.id) || {
            animeId: nom.anime.id,
            title: nom.anime.titleEnglish || nom.anime.titleRomaji,
            coverImageUrl: nom.anime.coverImageUrl,
            totalVotes: 0,
            nominationCount: 0,
          };
          existing.totalVotes += nom._count.votes;
          existing.nominationCount += 1;
          animeVotesMap.set(nom.anime.id, existing);
        }

        return {
          id: nom.id,
          nomineeLabel: nom.nomineeLabel,
          nomineeSubtitle: nom.nomineeSubtitle,
          imageUrl: nom.imageUrl || nom.anime?.coverImageUrl || null,
          voteCount: nom._count.votes,
          percentage:
            totalCatVotes > 0 ? Math.round((nom._count.votes / totalCatVotes) * 1000) / 10 : 0,
          rank: idx + 1,
        };
      });

    return {
      id: cat.id,
      name: cat.name,
      groupName: cat.groupName,
      active: cat.active,
      totalVotes: totalCatVotes,
      nominees,
    };
  });

  const animeTotals = [...animeVotesMap.values()].sort((a, b) => b.totalVotes - a.totalVotes);

  return NextResponse.json({
    summary: {
      totalVotes,
      uniqueVoters: uniqueVotersGroup.length,
      categoriesWithVotes: categoryResults.filter((c) => c.totalVotes > 0).length,
    },
    editions: editions.map((ed) => ({
      ...ed,
      votingState: computeVotingOpenState(ed),
    })),
    categoryResults,
    animeTotals,
    recentVoteLogs,
    adminVotingLogs,
  });
}

export async function PATCH(request: NextRequest) {
  const guard = await requireAdminApi('voting:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = votingConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const edition = await prisma.awardEdition.findUnique({ where: { id: parsed.data.editionId } });
  if (!edition) {
    return NextResponse.json({ error: 'Award edition not found.' }, { status: 404 });
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);
  const action = parsed.data.action || 'UPDATE_SCHEDULE';

  if ((action === 'PUBLISH_RESULTS' || action === 'UNPUBLISH_RESULTS') && !hasPermission(guard.auth.user.role, 'results:publish')) {
    return NextResponse.json(
      { error: 'Only Super Admins can publish or unpublish official award results.' },
      { status: 403 }
    );
  }

  const now = new Date();

  if (action === 'PUBLISH_RESULTS') {
    const votingState = computeVotingOpenState(edition);
    if (votingState.isOpen) {
      return NextResponse.json(
        { error: 'Close voting before publishing official award results.' },
        { status: 400 }
      );
    }

    const categories = await prisma.awardCategory.findMany({
      where: { editionId: edition.id, active: true },
      include: {
        nominations: {
          where: { removedAt: null },
          include: { _count: { select: { votes: true } } },
        },
      },
    });

    const published = await prisma.$transaction(async (tx) => {
      await tx.resultsSnapshot.deleteMany({ where: { editionId: edition.id } });

      for (const cat of categories) {
        const sorted = [...cat.nominations].sort((a, b) => b._count.votes - a._count.votes);
        const totalCatVotes = sorted.reduce((s, n) => s + n._count.votes, 0);
        const topVotes = sorted[0]?._count.votes ?? 0;
        const winnerCount = topVotes > 0 ? sorted.filter((n) => n._count.votes === topVotes).length : 0;

        for (let i = 0; i < sorted.length; i++) {
          const nom = sorted[i];
          const isTop = topVotes > 0 && nom._count.votes === topVotes;
          await tx.resultsSnapshot.create({
            data: {
              editionId: edition.id,
              categoryId: cat.id,
              nominationId: nom.id,
              nomineeLabel: nom.nomineeLabel,
              nomineeSubtitle: nom.nomineeSubtitle,
              imageUrl: nom.imageUrl,
              voteCount: nom._count.votes,
              totalCategoryVotes: totalCatVotes,
              percentage: totalCatVotes > 0 ? (nom._count.votes / totalCatVotes) * 100 : 0,
              rank: i + 1,
              isWinner: isTop,
              isTie: isTop && winnerCount > 1,
              publishedAt: now,
            },
          });
        }
      }

      const nextEd = await tx.awardEdition.update({
        where: { id: edition.id },
        data: { resultsPublishedAt: now, resultsPublishedBy: guard.auth.user.id },
      });

      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'RESULTS_PUBLISH',
          entityType: 'RESULTS_PUBLICATION',
          entityId: edition.id,
          summary: `Published official results snapshot for "${edition.name}".`,
          ipAddress,
          userAgent,
        },
        tx
      );

      return nextEd;
    });

    return NextResponse.json({
      edition: { ...published, votingState: computeVotingOpenState(published) },
    });
  }

  if (action === 'UNPUBLISH_RESULTS') {
    const nextEd = await prisma.$transaction(async (tx) => {
      const updated = await tx.awardEdition.update({
        where: { id: edition.id },
        data: { resultsPublishedAt: null, resultsPublishedBy: null },
      });
      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'RESULTS_UNPUBLISH',
          entityType: 'RESULTS_PUBLICATION',
          entityId: edition.id,
          summary: `Unpublished results for "${edition.name}".`,
          ipAddress,
          userAgent,
        },
        tx
      );
      return updated;
    });
    return NextResponse.json({
      edition: { ...nextEd, votingState: computeVotingOpenState(nextEd) },
    });
  }

  let nextOpensAt =
    parsed.data.votingOpensAt !== undefined
      ? parsed.data.votingOpensAt
        ? new Date(parsed.data.votingOpensAt)
        : null
      : edition.votingOpensAt;
  const nextClosesAt = parsed.data.votingClosesAt
    ? new Date(parsed.data.votingClosesAt)
    : edition.votingClosesAt;
  let nextManuallyClosed =
    parsed.data.votingManuallyClosed ?? edition.votingManuallyClosed;

  if (action === 'OPEN_VOTING') {
    if (nextClosesAt <= now) {
      return NextResponse.json(
        { error: 'Cannot open voting because the closing deadline has already passed. Extend votingClosesAt first.' },
        { status: 400 }
      );
    }
    nextOpensAt = nextOpensAt && nextOpensAt <= now ? nextOpensAt : now;
    nextManuallyClosed = false;
  } else if (action === 'CLOSE_VOTING') {
    nextManuallyClosed = true;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.awardEdition.update({
      where: { id: edition.id },
      data: {
        votingOpensAt: nextOpensAt,
        votingClosesAt: nextClosesAt,
        votingManuallyClosed: nextManuallyClosed,
      },
    });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: `VOTING_${action}`,
        entityType: 'VOTING_CONFIG',
        entityId: edition.id,
        summary: `Updated voting configuration (${action}) for "${edition.name}".`,
        before: {
          votingOpensAt: edition.votingOpensAt,
          votingClosesAt: edition.votingClosesAt,
          votingManuallyClosed: edition.votingManuallyClosed,
        },
        after: {
          votingOpensAt: next.votingOpensAt,
          votingClosesAt: next.votingClosesAt,
          votingManuallyClosed: next.votingManuallyClosed,
        },
        ipAddress,
        userAgent,
      },
      tx
    );
    return next;
  });

  return NextResponse.json({
    edition: { ...updated, votingState: computeVotingOpenState(updated) },
  });
}

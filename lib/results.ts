import { prisma } from './prisma';
import { getOrCreate2026Edition } from './auth';

export type CalculatedStanding = {
  nominationId: string;
  nomineeLabel: string;
  nomineeSubtitle: string | null;
  imageUrl: string | null;
  voteCount: number;
  totalCategoryVotes: number;
  percentage: number;
  rank: number;
  isWinner: boolean;
  isTie: boolean;
};

export function computeCategoryStandings(
  nominations: { id: string; nomineeLabel: string; nomineeSubtitle: string | null; imageUrl: string | null; voteCount: number }[]
): CalculatedStanding[] {
  const totalCategoryVotes = nominations.reduce((sum, n) => sum + n.voteCount, 0);
  const sorted = [...nominations].sort((a, b) => b.voteCount - a.voteCount || a.nomineeLabel.localeCompare(b.nomineeLabel));

  const maxVotes = sorted[0]?.voteCount ?? 0;
  const topCount = maxVotes > 0 ? sorted.filter((n) => n.voteCount === maxVotes).length : 0;

  let currentRank = 1;
  return sorted.map((n, index) => {
    if (index > 0 && n.voteCount < sorted[index - 1].voteCount) {
      currentRank = index + 1;
    }
    const percentage = totalCategoryVotes > 0 ? (n.voteCount / totalCategoryVotes) * 100 : 0;
    const isWinner = maxVotes > 0 && n.voteCount === maxVotes;
    const isTie = isWinner && topCount > 1;
    return {
      nominationId: n.id,
      nomineeLabel: n.nomineeLabel,
      nomineeSubtitle: n.nomineeSubtitle,
      imageUrl: n.imageUrl,
      voteCount: n.voteCount,
      totalCategoryVotes,
      percentage: Number(percentage.toFixed(4)),
      rank: currentRank,
      isWinner,
      isTie,
    };
  });
}

export async function calculateAndSnapshot2026Results() {
  const edition = await getOrCreate2026Edition();
  const categories = await prisma.awardCategory.findMany({
    where: { editionId: edition.id, active: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      nominations: {
        where: { removedAt: null },
        include: {
          _count: { select: { votes: true } },
        },
      },
    },
  });

  const calculatedAt = new Date();
  const summary: { categoryId: string; categoryName: string; totalVotes: number; winners: string[]; hasTie: boolean }[] = [];

  await prisma.$transaction(async (tx) => {
    await tx.resultsSnapshot.deleteMany({ where: { editionId: edition.id } });

    for (const cat of categories) {
      const standings = computeCategoryStandings(
        cat.nominations.map((n) => ({
          id: n.id,
          nomineeLabel: n.nomineeLabel,
          nomineeSubtitle: n.nomineeSubtitle,
          imageUrl: n.imageUrl,
          voteCount: n._count.votes,
        }))
      );

      if (standings.length > 0) {
        await tx.resultsSnapshot.createMany({
          data: standings.map((s) => ({
            editionId: edition.id,
            categoryId: cat.id,
            nominationId: s.nominationId,
            nomineeLabel: s.nomineeLabel,
            nomineeSubtitle: s.nomineeSubtitle,
            imageUrl: s.imageUrl,
            voteCount: s.voteCount,
            totalCategoryVotes: s.totalCategoryVotes,
            percentage: s.percentage,
            rank: s.rank,
            isWinner: s.isWinner,
            isTie: s.isTie,
            calculatedAt,
            publishedAt: edition.resultsPublishedAt,
          })),
        });
      }

      const winners = standings.filter((s) => s.isWinner).map((s) => s.nomineeLabel);
      summary.push({
        categoryId: cat.id,
        categoryName: cat.name,
        totalVotes: standings[0]?.totalCategoryVotes ?? 0,
        winners,
        hasTie: standings.some((s) => s.isTie),
      });
    }
  });

  return { calculatedAt, summary };
}

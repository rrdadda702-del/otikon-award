import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const edition = await getOrCreate2026Edition();

  if (!edition.resultsPublishedAt) {
    return NextResponse.json({
      status: 'RESULTS_NOT_PUBLISHED',
      message: 'Official 2026 winners remain hidden until voting closes and official publication is authorized.',
      votingClosesAt: edition.votingClosesAt,
      resultsPublishedAt: null,
      categories: [],
    });
  }

  const categories = await prisma.awardCategory.findMany({
    where: { editionId: edition.id, active: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      snapshots: {
        where: { publishedAt: { not: null } },
        orderBy: [{ rank: 'asc' }, { voteCount: 'desc' }],
      },
    },
  });

  return NextResponse.json({
    status: 'PUBLISHED',
    edition: {
      year: edition.year,
      name: edition.name,
      votingClosesAt: edition.votingClosesAt,
      resultsPublishedAt: edition.resultsPublishedAt,
    },
    categories: categories.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      groupName: cat.groupName,
      nomineeType: cat.nomineeType,
      winners: cat.snapshots.filter((s) => s.isWinner),
      standings: cat.snapshots,
    })),
  });
}

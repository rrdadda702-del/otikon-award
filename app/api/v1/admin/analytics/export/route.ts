import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser, getOrCreate2026Edition } from '@/lib/auth';
import { getDateRangeFromFilter } from '@/lib/analytics';

export const runtime = 'nodejs';

function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  return rows
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const sp = request.nextUrl.searchParams;
  const report = sp.get('report') || 'votes';
  const { start, end } = getDateRangeFromFilter(sp.get('range'), sp.get('start'), sp.get('end'));
  let csv = '';
  let filename = `otikon-2026-${report}.csv`;

  if (report === 'votes') {
    const edition = await getOrCreate2026Edition();
    const cats = await prisma.awardCategory.findMany({
      where: { editionId: edition.id },
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { votes: true, nominations: { where: { removedAt: null } } } } },
    });
    csv = toCsv([
      ['Category', 'Group', 'Nominee Type', 'Active', 'Approved Nominations', 'Total Votes'],
      ...cats.map((c) => [c.name, c.groupName, c.nomineeType, c.active, c._count.nominations, c._count.votes]),
    ]);
  } else if (report === 'visitors') {
    const events = await prisma.visitorEvent.findMany({
      where: { isTestData: false, createdAt: { gte: start, lte: end } },
      select: { path: true, deviceCategory: true, browserCategory: true, region: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });
    csv = toCsv([
      ['Timestamp', 'Path', 'Device', 'Browser', 'Region'],
      ...events.map((e) => [e.createdAt.toISOString(), e.path, e.deviceCategory, e.browserCategory, e.region]),
    ]);
  } else if (report === 'eligibility') {
    const anime = await prisma.anime.findMany({
      include: { eligibility: true },
      orderBy: { popularity: 'desc' },
      take: 1000,
    });
    csv = toCsv([
      ['Anime ID', 'AniList ID', 'Title', 'Format', 'Season', 'Year', 'Eligibility Status', 'Reason'],
      ...anime.map((a) => [
        a.id,
        a.aniListId,
        a.titleEnglish || a.titleRomaji,
        a.format,
        a.releaseSeason,
        a.releaseYear,
        a.eligibility?.status || 'NEEDS_REVIEW',
        a.eligibility?.reason || '',
      ]),
    ]);
  } else if (report === 'results') {
    const edition = await getOrCreate2026Edition();
    const snaps = await prisma.resultsSnapshot.findMany({
      where: { editionId: edition.id },
      include: { category: { select: { name: true, groupName: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { rank: 'asc' }],
    });
    csv = toCsv([
      ['Category', 'Group', 'Rank', 'Nominee', 'Votes', 'Total Category Votes', 'Percentage', 'Winner', 'Tie'],
      ...snaps.map((s) => [
        s.category.name,
        s.category.groupName,
        s.rank,
        s.nomineeLabel,
        s.voteCount,
        s.totalCategoryVotes,
        `${s.percentage.toFixed(2)}%`,
        s.isWinner,
        s.isTie,
      ]),
    ]);
  } else {
    return NextResponse.json({ error: 'Unknown report type' }, { status: 400 });
  }

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

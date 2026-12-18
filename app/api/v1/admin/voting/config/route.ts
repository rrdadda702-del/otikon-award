import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getVotingStatus, recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const status = await getVotingStatus();
  const categories = await prisma.awardCategory.findMany({
    where: { editionId: status.edition.id, active: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      nominations: {
        where: { removedAt: null },
        include: { _count: { select: { votes: true } } },
      },
      _count: { select: { votes: true } },
    },
  });

  return NextResponse.json({
    status,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      groupName: c.groupName,
      totalVotes: c._count.votes,
      nominations: c.nominations
        .map((n) => ({ id: n.id, label: n.nomineeLabel, votes: n._count.votes }))
        .sort((a, b) => b.votes - a.votes),
    })),
  });
}

const configSchema = z.object({
  votingOpensAt: z.string().datetime().optional(),
  votingClosesAt: z.string().datetime().optional(),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = configSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid date configuration' }, { status: 400 });
  }

  const status = await getVotingStatus();
  const updated = await prisma.awardEdition.update({
    where: { id: status.edition.id },
    data: {
      ...(parsed.data.votingOpensAt ? { votingOpensAt: new Date(parsed.data.votingOpensAt) } : {}),
      ...(parsed.data.votingClosesAt ? { votingClosesAt: new Date(parsed.data.votingClosesAt) } : {}),
    },
  });

  await recordAdminAuditLog(auth.user.id, 'VOTING_WINDOW_CONFIGURED', 'EDITION', updated.id, parsed.data);
  return NextResponse.json({ edition: updated });
}

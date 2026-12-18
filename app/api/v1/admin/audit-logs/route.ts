import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const [adminLogs, voteLogs] = await Promise.all([
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.voteAuditLog.findMany({
      orderBy: { changedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        voteId: true,
        categoryId: true,
        oldNominationId: true,
        newNominationId: true,
        action: true,
        changedAt: true,
      },
    }),
  ]);

  return NextResponse.json({ adminLogs, voteLogs });
}

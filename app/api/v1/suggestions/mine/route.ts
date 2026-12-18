import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthenticatedUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const suggestions = await prisma.nominationSuggestion.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      category: { select: { id: true, name: true, groupName: true, nomineeType: true } },
    },
  });

  return NextResponse.json({ suggestions });
}

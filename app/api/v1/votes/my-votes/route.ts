import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthenticatedUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const votes = await prisma.vote.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      category: { select: { id: true, slug: true, name: true, groupName: true, nomineeType: true } },
      nomination: {
        select: {
          id: true,
          nomineeLabel: true,
          nomineeSubtitle: true,
          imageUrl: true,
          animeId: true,
          characterId: true,
          voiceActorId: true,
          musicTrackId: true,
          studioId: true,
          staffId: true,
        },
      },
    },
  });

  return NextResponse.json({ votes });
}

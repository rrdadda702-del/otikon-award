import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const status = (request.nextUrl.searchParams.get('status') || '').toUpperCase();
  const suggestions = await prisma.nominationSuggestion.findMany({
    where: status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status) ? { status: status as 'PENDING' | 'APPROVED' | 'REJECTED' } : {},
    orderBy: { createdAt: 'desc' },
    take: 150,
    include: {
      user: { select: { id: true, username: true } },
      category: { select: { id: true, name: true, groupName: true, nomineeType: true } },
      anime: { select: { id: true, coverImageUrl: true } },
      character: { select: { id: true, imageUrl: true } },
      voiceActor: { select: { id: true, imageUrl: true } },
      musicTrack: { select: { id: true, coverImageUrl: true } },
      studio: { select: { id: true, imageUrl: true } },
    },
  });

  return NextResponse.json({ suggestions });
}

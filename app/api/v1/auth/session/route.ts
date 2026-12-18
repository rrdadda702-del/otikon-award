import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  const profile = await prisma.userProfile.findUnique({
    where: { userId: sessionUser.id },
    select: {
      displayName: true,
      avatarUrl: true,
      bio: true,
      showVotingHistory: true,
      showSuggestions: true,
    },
  });

  return NextResponse.json({
    authenticated: true,
    user: {
      id: sessionUser.id,
      username: sessionUser.username,
      role: sessionUser.role,
      emailVerified: Boolean(sessionUser.emailVerifiedAt),
      profile,
    },
  });
}

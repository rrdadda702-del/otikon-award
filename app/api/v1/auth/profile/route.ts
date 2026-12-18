import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { clearSessionCookie, requireAuthenticatedUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(50).optional(),
  bio: z.string().trim().max(400).optional(),
  avatarUrl: z.string().url().max(300).optional().or(z.literal('')),
  showVotingHistory: z.boolean().optional(),
  showSuggestions: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
      createdAt: true,
      profile: true,
      _count: { select: { votes: true, suggestions: true } },
    },
  });

  return NextResponse.json({ user });
}

export async function PATCH(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' }, { status: 400 });
  }

  const profile = await prisma.userProfile.upsert({
    where: { userId: auth.user.id },
    create: {
      userId: auth.user.id,
      displayName: parsed.data.displayName || auth.user.username,
      bio: parsed.data.bio || null,
      avatarUrl: parsed.data.avatarUrl || null,
      showVotingHistory: parsed.data.showVotingHistory ?? false,
      showSuggestions: parsed.data.showSuggestions ?? true,
    },
    update: {
      ...(parsed.data.displayName !== undefined ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      ...(parsed.data.avatarUrl !== undefined ? { avatarUrl: parsed.data.avatarUrl || null } : {}),
      ...(parsed.data.showVotingHistory !== undefined ? { showVotingHistory: parsed.data.showVotingHistory } : {}),
      ...(parsed.data.showSuggestions !== undefined ? { showSuggestions: parsed.data.showSuggestions } : {}),
    },
  });

  return NextResponse.json({ profile });
}

export async function DELETE(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const suffix = auth.user.id.slice(0, 8);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: auth.user.id },
      data: {
        deletedAt: new Date(),
        email: `deleted_${suffix}_${Date.now()}@deleted.local`,
        username: `deleted_${suffix}_${Date.now()}`,
      },
    }),
    prisma.userSession.updateMany({
      where: { userId: auth.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  const response = NextResponse.json({ message: 'Account deleted successfully.' });
  clearSessionCookie(response);
  return response;
}

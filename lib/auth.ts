import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { UserRole } from '@prisma/client';
import { prisma } from './prisma';
import { generateToken, hashToken, signValue, verifySignedValue } from './crypto';
import { DEFAULT_VOTING_CLOSES_AT, DEFAULT_VOTING_OPENS_AT, EDITION_YEAR, ELIGIBILITY_END, ELIGIBILITY_START } from './constants';

export const SESSION_COOKIE_NAME = 'otikon_session';
const SESSION_TTL_DAYS = 14;

export type SessionUser = {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  emailVerifiedAt: Date | null;
  suspendedAt: Date | null;
  sessionId: string;
};

export async function createUserSession(userId: string, userAgent?: string | null) {
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await prisma.userSession.create({
    data: {
      userId,
      tokenHash,
      userAgent: userAgent?.slice(0, 300) || null,
      expiresAt,
    },
  });

  return {
    rawToken,
    signedCookie: signValue(rawToken),
    expiresAt,
    sessionId: session.id,
  };
}

export function attachSessionCookie(response: NextResponse, signedCookie: string, expiresAt: Date) {
  response.cookies.set(SESSION_COOKIE_NAME, signedCookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawCookie) return null;

    const rawToken = verifySignedValue(rawCookie);
    if (!rawToken) return null;

    const tokenHash = hashToken(rawToken);
    const session = await prisma.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true,
            emailVerifiedAt: true,
            suspendedAt: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      return null;
    }
    if (!session.user || session.user.deletedAt || session.user.suspendedAt) {
      return null;
    }

    // Touch lastSeenAt asynchronously if stale (> 60s)
    if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
      prisma.userSession
        .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
        .catch(() => {});
    }

    return {
      id: session.user.id,
      username: session.user.username,
      email: session.user.email,
      role: session.user.role,
      emailVerifiedAt: session.user.emailVerifiedAt,
      suspendedAt: session.user.suspendedAt,
      sessionId: session.id,
    };
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) };
  }
  return { user };
}

export async function requireAdminUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) };
  }
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    return { error: NextResponse.json({ error: 'Administrator privileges required.' }, { status: 403 }) };
  }
  return { user };
}

export async function requireSuperAdminUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) };
  }
  if (user.role !== 'SUPER_ADMIN') {
    return { error: NextResponse.json({ error: 'Super administrator privileges required.' }, { status: 403 }) };
  }
  return { user };
}

export async function recordAdminAuditLog(
  adminId: string,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: Record<string, unknown>
) {
  await prisma.adminAuditLog.create({
    data: {
      adminId,
      action,
      entityType,
      entityId: entityId || null,
      metadata: metadata ? (metadata as object) : undefined,
    },
  });
}

export async function getOrCreate2026Edition() {
  let edition = await prisma.awardEdition.findUnique({ where: { year: EDITION_YEAR } });
  if (!edition) {
    edition = await prisma.awardEdition.create({
      data: {
        year: EDITION_YEAR,
        name: 'OTIKON AWARD 2026',
        eligibilityStart: ELIGIBILITY_START,
        eligibilityEnd: ELIGIBILITY_END,
        votingOpensAt: DEFAULT_VOTING_OPENS_AT,
        votingClosesAt: DEFAULT_VOTING_CLOSES_AT,
      },
    });
  }
  return edition;
}

export async function getVotingStatus() {
  const edition = await getOrCreate2026Edition();
  const now = new Date();
  const opensAt = edition.votingOpensAt;
  const closesAt = edition.votingClosesAt;

  const isBeforeOpen = opensAt ? now < opensAt : true;
  const isAfterDeadline = now > closesAt;
  const isOpen = Boolean(opensAt) && !isBeforeOpen && !isAfterDeadline && !edition.votingManuallyClosed;
  const isPublished = Boolean(edition.resultsPublishedAt);

  return {
    edition,
    now,
    isOpen,
    isBeforeOpen,
    isAfterDeadline,
    isManuallyClosed: edition.votingManuallyClosed,
    isPublished,
  };
}

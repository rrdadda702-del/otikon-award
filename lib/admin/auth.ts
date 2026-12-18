import crypto from 'node:crypto';
import argon2 from 'argon2';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSessionUser, SESSION_COOKIE_NAME } from '@/lib/auth';
import { hashToken as hashStandardToken, verifySignedValue } from '@/lib/crypto';
import { extractRequestMeta, recordAuditLog } from './audit';

export const ADMIN_SESSION_COOKIE = 'otikon_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes
const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const IP_MAX_FAILURES = 15;

// Precomputed dummy Argon2id hash for timing-safe verification when a user does not exist.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHR2YWx1ZTEyMw$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export type AdminPermission =
  | 'dashboard:read'
  | 'anime:read'
  | 'anime:write'
  | 'anime:delete'
  | 'anime:bulk_delete'
  | 'eligibility:review'
  | 'awards:manage'
  | 'nominations:manage'
  | 'voting:read'
  | 'voting:manage'
  | 'results:publish'
  | 'import:run'
  | 'logs:read'
  | 'backups:read'
  | 'backups:create'
  | 'backups:restore'
  | 'backups:schedule'
  | 'admins:manage';

const ADMIN_PERMISSIONS = new Set<AdminPermission>([
  'dashboard:read',
  'anime:read',
  'anime:write',
  'anime:delete',
  'eligibility:review',
  'awards:manage',
  'nominations:manage',
  'voting:read',
  'voting:manage',
  'import:run',
  'logs:read',
  'backups:read',
  'backups:create',
]);

const SUPER_ADMIN_ONLY_PERMISSIONS = new Set<AdminPermission>([
  'anime:bulk_delete',
  'results:publish',
  'backups:restore',
  'backups:schedule',
  'admins:manage',
]);

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (role === 'ADMIN') {
    return ADMIN_PERMISSIONS.has(permission) && !SUPER_ADMIN_ONLY_PERMISSIONS.has(permission);
  }
  return false;
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export function hashToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET || '';
  return crypto.createHmac('sha256', secret || 'otikon-session-fallback').update(rawToken).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export interface AuthenticatedAdmin {
  sessionId: string;
  user: {
    id: string;
    username: string;
    email: string;
    role: UserRole;
    displayName: string | null;
  };
}

export async function getAdminSession(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (rawToken && rawToken.length >= 32) {
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    const session = await prisma.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true,
            suspendedAt: true,
            deletedAt: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });

    if (
      session &&
      !session.revokedAt &&
      session.expiresAt > now &&
      session.user &&
      !session.user.deletedAt &&
      !session.user.suspendedAt &&
      isAdminRole(session.user.role)
    ) {
      if (now.getTime() - session.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS) {
        prisma.userSession
          .update({
            where: { id: session.id },
            data: { lastSeenAt: now },
          })
          .catch(() => {});
      }

      return {
        sessionId: session.id,
        user: {
          id: session.user.id,
          username: session.user.username,
          email: session.user.email,
          role: session.user.role,
          displayName: session.user.profile?.displayName ?? null,
        },
      };
    }
  }

  // Fallback: recognize an active signed otikon_session cookie for ADMIN / SUPER_ADMIN users
  const standardUser = await getSessionUser();
  if (standardUser && isAdminRole(standardUser.role)) {
    return {
      sessionId: standardUser.sessionId,
      user: {
        id: standardUser.id,
        username: standardUser.username,
        email: standardUser.email,
        role: standardUser.role,
        displayName: standardUser.username,
      },
    };
  }

  return null;
}

export async function requireAdminApi(
  permission?: AdminPermission
): Promise<{ auth: AuthenticatedAdmin; errorResponse?: never } | { auth?: never; errorResponse: NextResponse }> {
  const auth = await getAdminSession();
  if (!auth) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Administrator authentication required.' },
        { status: 401 }
      ),
    };
  }
  if (permission && !hasPermission(auth.user.role, permission)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Insufficient administrator permissions for this action.' },
        { status: 403 }
      ),
    };
  }
  return { auth };
}

export async function checkLoginRateLimit(identifier: string, ipAddress: string | null) {
  const since = new Date(Date.now() - LOCKOUT_WINDOW_MS);
  const normalized = identifier.trim().toLowerCase();

  const [identifierFailures, ipFailures] = await Promise.all([
    prisma.loginAttempt.count({
      where: { identifier: normalized, success: false, createdAt: { gte: since } },
    }),
    ipAddress
      ? prisma.loginAttempt.count({
          where: { ipAddress, success: false, createdAt: { gte: since } },
        })
      : Promise.resolve(0),
  ]);

  if (identifierFailures >= LOCKOUT_MAX_ATTEMPTS || ipFailures >= IP_MAX_FAILURES) {
    return {
      blocked: true,
      retryAfterMinutes: 15,
    };
  }
  return { blocked: false, retryAfterMinutes: 0 };
}

export async function authenticateAdminLogin(params: {
  identifier: string;
  password: string;
  request?: NextRequest;
}) {
  const normalized = params.identifier.trim().toLowerCase();
  const { ipAddress, userAgent } = extractRequestMeta(params.request);

  const rateCheck = await checkLoginRateLimit(normalized, ipAddress);
  if (rateCheck.blocked) {
    await prisma.loginAttempt.create({
      data: {
        identifier: normalized,
        ipAddress,
        success: false,
        reason: 'RATE_LIMITED',
      },
    });
    return {
      ok: false as const,
      status: 429,
      error: `Too many failed login attempts. Please wait ${rateCheck.retryAfterMinutes} minutes before trying again.`,
    };
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { email: { equals: normalized, mode: 'insensitive' } },
        { username: { equals: params.identifier.trim(), mode: 'insensitive' } },
      ],
    },
    include: { profile: { select: { displayName: true } } },
  });

  if (!user) {
    await verifyPassword(DUMMY_PASSWORD_HASH, params.password);
    await prisma.loginAttempt.create({
      data: {
        identifier: normalized,
        ipAddress,
        success: false,
        reason: 'USER_NOT_FOUND',
      },
    });
    return { ok: false as const, status: 401, error: 'Invalid credentials.' };
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    await prisma.loginAttempt.create({
      data: {
        identifier: normalized,
        ipAddress,
        success: false,
        reason: 'ACCOUNT_LOCKED',
      },
    });
    await recordAuditLog({
      adminId: user.id,
      action: 'ADMIN_LOGIN_BLOCKED',
      entityType: 'AUTH',
      entityId: user.id,
      summary: 'Login blocked due to temporary account lockout.',
      ipAddress,
      userAgent,
    });
    return {
      ok: false as const,
      status: 423,
      error: 'Account temporarily locked due to repeated failed login attempts. Try again later.',
    };
  }

  const passwordValid = await verifyPassword(user.passwordHash, params.password);

  if (!passwordValid || !isAdminRole(user.role) || user.suspendedAt) {
    const nextFailures = user.failedLoginAttempts + 1;
    const shouldLock = nextFailures >= LOCKOUT_MAX_ATTEMPTS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: nextFailures,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_WINDOW_MS) : user.lockedUntil,
      },
    });
    await prisma.loginAttempt.create({
      data: {
        identifier: normalized,
        ipAddress,
        success: false,
        reason: !passwordValid
          ? 'INVALID_PASSWORD'
          : user.suspendedAt
            ? 'ACCOUNT_SUSPENDED'
            : 'INSUFFICIENT_ROLE',
      },
    });
    if (isAdminRole(user.role)) {
      await recordAuditLog({
        adminId: user.id,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'AUTH',
        entityId: user.id,
        summary: user.suspendedAt ? 'Suspended admin login rejected.' : 'Invalid password attempt.',
        extra: { failedAttempts: nextFailures, locked: shouldLock },
        ipAddress,
        userAgent,
      });
    }
    return {
      ok: false as const,
      status: user.suspendedAt ? 403 : 401,
      error: user.suspendedAt
        ? 'This administrator account is suspended.'
        : 'Invalid credentials.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await tx.userSession.create({
      data: {
        userId: user.id,
        tokenHash,
        userAgent: userAgent?.slice(0, 500) ?? null,
        expiresAt,
      },
    });
    await tx.loginAttempt.create({
      data: {
        identifier: normalized,
        ipAddress,
        success: true,
        reason: 'SUCCESS',
      },
    });
    await recordAuditLog(
      {
        adminId: user.id,
        action: 'ADMIN_LOGIN',
        entityType: 'AUTH',
        entityId: user.id,
        summary: `Administrator ${user.username} (${user.role}) signed in.`,
        ipAddress,
        userAgent,
      },
      tx
    );
  });

  return {
    ok: true as const,
    rawToken,
    expiresAt,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      displayName: user.profile?.displayName ?? null,
    },
  };
}

export function attachSessionCookie(response: NextResponse, rawToken: string, expiresAt: Date) {
  response.cookies.set(ADMIN_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function revokeAdminSession(request?: NextRequest) {
  const cookieStore = await cookies();
  const rawAdminToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const rawStandardCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  const tokenHashes: string[] = [];
  if (rawAdminToken) tokenHashes.push(hashToken(rawAdminToken));
  if (rawStandardCookie) {
    const rawStd = verifySignedValue(rawStandardCookie);
    if (rawStd) tokenHashes.push(hashStandardToken(rawStd));
  }
  if (tokenHashes.length === 0) return;

  const { ipAddress, userAgent } = extractRequestMeta(request);
  const sessions = await prisma.userSession.findMany({
    where: { tokenHash: { in: tokenHashes }, revokedAt: null },
    include: { user: { select: { id: true, username: true, role: true } } },
  });
  if (sessions.length === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.userSession.updateMany({
      where: { id: { in: sessions.map((s) => s.id) }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const primaryUser = sessions[0]?.user;
    if (primaryUser && isAdminRole(primaryUser.role)) {
      await recordAuditLog(
        {
          adminId: primaryUser.id,
          action: 'ADMIN_LOGOUT',
          entityType: 'AUTH',
          entityId: primaryUser.id,
          summary: `Administrator ${primaryUser.username} signed out.`,
          ipAddress,
          userAgent,
        },
        tx
      );
    }
  });
}

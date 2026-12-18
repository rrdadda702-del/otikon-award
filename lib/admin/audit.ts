import type { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface AuditLogInput {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  before?: unknown;
  after?: unknown;
  extra?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export function extractRequestMeta(request?: NextRequest | Request | null): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  if (!request) return { ipAddress: null, userAgent: null };
  const headers = request.headers;
  const forwarded = headers.get('x-forwarded-for');
  const ipAddress =
    (forwarded ? forwarded.split(',')[0]?.trim() : null) ||
    headers.get('x-real-ip') ||
    null;
  const userAgent = headers.get('user-agent') || null;
  return { ipAddress, userAgent };
}

export async function recordAuditLog(
  input: AuditLogInput,
  db: DbClient = prisma
) {
  const metadata: Record<string, unknown> = {
    ...(input.extra || {}),
  };
  if (input.summary !== undefined) metadata.summary = input.summary;
  if (input.before !== undefined) metadata.before = input.before;
  if (input.after !== undefined) metadata.after = input.after;
  if (input.ipAddress) metadata.ipAddress = input.ipAddress;
  if (input.userAgent) metadata.userAgent = input.userAgent;

  return db.adminAuditLog.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: metadata as Prisma.InputJsonValue,
    },
  });
}

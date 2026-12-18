import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi('logs:read');
  if (guard.errorResponse) return guard.errorResponse;

  const params = request.nextUrl.searchParams;
  const action = (params.get('action') || '').trim();
  const entityType = (params.get('entityType') || '').trim();
  const adminId = (params.get('adminId') || '').trim();
  const search = (params.get('search') || '').trim();
  const format = (params.get('format') || '').trim().toLowerCase();
  const page = Math.max(1, Number(params.get('page') || 1));
  const pageSize = Math.max(1, Math.min(100, Number(params.get('pageSize') || 30)));

  const andConditions: Prisma.AdminAuditLogWhereInput[] = [];
  if (action) andConditions.push({ action: { equals: action, mode: 'insensitive' } });
  if (entityType) andConditions.push({ entityType: { equals: entityType, mode: 'insensitive' } });
  if (adminId) andConditions.push({ adminId });
  if (search) {
    andConditions.push({
      OR: [
        { action: { contains: search, mode: 'insensitive' } },
        { entityType: { contains: search, mode: 'insensitive' } },
        { entityId: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.AdminAuditLogWhereInput = andConditions.length ? { AND: andConditions } : {};

  const [total, logs, distinctActions, distinctEntities, admins] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: format === 'csv' ? 0 : (page - 1) * pageSize,
      take: format === 'csv' ? 1000 : pageSize,
    }),
    prisma.adminAuditLog.findMany({
      distinct: ['action'],
      select: { action: true },
      orderBy: { action: 'asc' },
    }),
    prisma.adminAuditLog.findMany({
      distinct: ['entityType'],
      select: { entityType: true },
      orderBy: { entityType: 'asc' },
    }),
    prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
      select: { id: true, username: true, role: true },
    }),
  ]);

  const adminMap = new Map(admins.map((a) => [a.id, a]));
  const enriched = logs.map((log) => ({
    ...log,
    admin: adminMap.get(log.adminId) || { id: log.adminId, username: 'Unknown', role: 'ADMIN' },
  }));

  if (format === 'csv') {
    const header = ['Timestamp', 'Admin Username', 'Role', 'Action', 'Entity Type', 'Entity ID', 'Metadata'];
    const rows = enriched.map((l) => [
      l.createdAt.toISOString(),
      l.admin.username,
      l.admin.role,
      l.action,
      l.entityType,
      l.entityId ?? '',
      JSON.stringify(l.metadata ?? {}),
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="otikon-admin-audit-logs.csv"',
      },
    });
  }

  return NextResponse.json({
    logs: enriched,
    filters: {
      actions: distinctActions.map((a) => a.action),
      entityTypes: distinctEntities.map((e) => e.entityType),
      admins,
    },
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

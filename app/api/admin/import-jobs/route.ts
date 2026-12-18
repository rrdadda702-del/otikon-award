import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const guard = await requireAdminApi('import:run');
  if (guard.errorResponse) return guard.errorResponse;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get('page') || 1));
  const pageSize = Math.max(1, Math.min(50, Number(params.get('pageSize') || 20)));
  const status = (params.get('status') || '').trim().toUpperCase();

  const where = status && status !== 'ALL' ? { status } : {};

  try {
    const [total, jobs] = await Promise.all([
      prisma.importJob.count({ where }),
      prisma.importJob.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          source: true,
          mode: true,
          season: true,
          format: true,
          requestedPages: true,
          pagesScanned: true,
          sourceTotal: true,
          importedCount: true,
          createdCount: true,
          updatedCount: true,
          conflictCount: true,
          errorCount: true,
          status: true,
          missingReport: true,
          triggeredBy: true,
          createdAt: true,
          completedAt: true,
        },
      }),
    ]);

    const triggerIds = [
      ...new Set(jobs.map((j) => j.triggeredBy).filter((id): id is string => Boolean(id))),
    ];
    const admins = triggerIds.length
      ? await prisma.user.findMany({
          where: { id: { in: triggerIds } },
          select: { id: true, username: true },
        })
      : [];
    const adminMap = new Map(admins.map((a) => [a.id, a.username]));

    return NextResponse.json({
      jobs: jobs.map((j) => ({
        ...j,
        triggeredByUsername: j.triggeredBy ? adminMap.get(j.triggeredBy) || null : null,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to load import history.' },
      { status: 500 }
    );
  }
}

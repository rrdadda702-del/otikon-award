import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET() {
  const guard = await requireAdminApi('dashboard:read');
  if (guard.errorResponse) return guard.errorResponse;

  const [awaitingReview, pendingSuggestions, recentFailures, failedBackups] = await Promise.all([
    prisma.anime.count({
      where: {
        OR: [{ eligibility: { is: null } }, { eligibility: { status: 'NEEDS_REVIEW' } }],
      },
    }),
    prisma.nominationSuggestion.count({ where: { status: 'PENDING' } }),
    prisma.importJob.count({ where: { status: { in: ['FAILED', 'PARTIAL_FAILURE'] } } }),
    prisma.databaseBackup.count({ where: { status: 'FAILED' } }),
  ]);

  const items: {
    id: string;
    severity: 'info' | 'warning' | 'error';
    title: string;
    detail: string;
    href: string;
  }[] = [];

  if (awaitingReview > 0) {
    items.push({
      id: 'needs-review',
      severity: 'info',
      title: `${awaitingReview} anime awaiting eligibility review`,
      detail: 'Review imported or newly added anime before nominating them.',
      href: '/admin/eligibility?status=NEEDS_REVIEW',
    });
  }
  if (pendingSuggestions > 0) {
    items.push({
      id: 'pending-suggestions',
      severity: 'info',
      title: `${pendingSuggestions} pending nomination suggestions`,
      detail: 'Community suggestions are waiting for review.',
      href: '/admin/awards',
    });
  }
  if (recentFailures > 0) {
    items.push({
      id: 'failed-imports',
      severity: 'warning',
      title: `${recentFailures} import job(s) had errors`,
      detail: 'Inspect the Import Centre to retry failed records.',
      href: '/admin/import',
    });
  }
  if (failedBackups > 0) {
    items.push({
      id: 'failed-backups',
      severity: 'error',
      title: `${failedBackups} failed backup record(s)`,
      detail: 'Check Database Backups and run a fresh verified backup.',
      href: '/admin/backups',
    });
  }

  return NextResponse.json({ count: items.length, items });
}

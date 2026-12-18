import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

const schema = z.object({
  animeId: z.string().uuid(),
  status: z.enum(['ELIGIBLE', 'PROVISIONAL', 'INELIGIBLE', 'DELAYED', 'NEEDS_REVIEW']),
  reason: z.string().max(500).optional(),
  has2026Premiere: z.boolean().optional(),
  has2026Episodes: z.boolean().optional(),
  isRecap: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid eligibility payload' }, { status: 400 });
  }

  const { animeId, status, reason, has2026Premiere, has2026Episodes, isRecap } = parsed.data;
  const eligibility = await prisma.animeEligibility.upsert({
    where: { animeId },
    create: {
      animeId,
      status,
      reason: reason || null,
      has2026Premiere: has2026Premiere ?? status === 'ELIGIBLE',
      has2026Episodes: has2026Episodes ?? status === 'ELIGIBLE',
      isRecap: isRecap ?? false,
      reviewedBy: auth.user.id,
      reviewedAt: new Date(),
    },
    update: {
      status,
      ...(reason !== undefined ? { reason } : {}),
      ...(has2026Premiere !== undefined ? { has2026Premiere } : {}),
      ...(has2026Episodes !== undefined ? { has2026Episodes } : {}),
      ...(isRecap !== undefined ? { isRecap } : {}),
      reviewedBy: auth.user.id,
      reviewedAt: new Date(),
    },
  });

  await recordAdminAuditLog(auth.user.id, 'ELIGIBILITY_UPDATED', 'ANIME', animeId, {
    status,
    reason,
  });

  return NextResponse.json({ eligibility });
}

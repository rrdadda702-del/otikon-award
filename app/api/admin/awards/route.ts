import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';
import { initializeOtikon2026Edition } from '@/lib/admin/awards';
import { categorySchema, editionSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function GET() {
  const guard = await requireAdminApi('awards:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const [editions, categories, suggestionCounts] = await Promise.all([
    prisma.awardEdition.findMany({
      orderBy: { year: 'desc' },
      include: {
        _count: { select: { categories: true } },
      },
    }),
    prisma.awardCategory.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        edition: { select: { id: true, year: true, name: true } },
        _count: {
          select: {
            nominations: { where: { removedAt: null } },
            suggestions: { where: { status: 'PENDING' } },
            votes: true,
          },
        },
      },
    }),
    prisma.nominationSuggestion.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  return NextResponse.json({ editions, categories, suggestionCounts });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('awards:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);

  if (body.action === 'INITIALIZE_2026') {
    const result = await initializeOtikon2026Edition(
      guard.auth.user.id,
      ipAddress,
      userAgent
    );
    return NextResponse.json(result, { status: 201 });
  }

  if (body.type === 'EDITION') {
    const parsed = editionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const exists = await prisma.awardEdition.findUnique({ where: { year: parsed.data.year } });
    if (exists) {
      return NextResponse.json(
        { error: `Award edition for ${parsed.data.year} already exists.` },
        { status: 409 }
      );
    }

    const edition = await prisma.$transaction(async (tx) => {
      const created = await tx.awardEdition.create({
        data: {
          year: parsed.data.year,
          name: parsed.data.name,
          eligibilityStart: new Date(parsed.data.eligibilityStart),
          eligibilityEnd: new Date(parsed.data.eligibilityEnd),
          votingOpensAt: parsed.data.votingOpensAt ? new Date(parsed.data.votingOpensAt) : null,
          votingClosesAt: new Date(parsed.data.votingClosesAt),
          votingManuallyClosed: parsed.data.votingManuallyClosed ?? false,
        },
      });
      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'AWARD_EDITION_CREATE',
          entityType: 'AWARD_EDITION',
          entityId: created.id,
          summary: `Created award edition "${created.name}" (${created.year}).`,
          after: created,
          ipAddress,
          userAgent,
        },
        tx
      );
      return created;
    });

    return NextResponse.json({ edition }, { status: 201 });
  }

  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const dup = await prisma.awardCategory.findFirst({
    where: {
      editionId: parsed.data.editionId,
      OR: [
        { slug: parsed.data.slug },
        { name: { equals: parsed.data.name, mode: 'insensitive' } },
      ],
    },
  });
  if (dup) {
    return NextResponse.json(
      { error: 'A category with that slug or name already exists in this edition.' },
      { status: 409 }
    );
  }

  const category = await prisma.$transaction(async (tx) => {
    const created = await tx.awardCategory.create({
      data: {
        editionId: parsed.data.editionId,
        slug: parsed.data.slug,
        name: parsed.data.name,
        groupName: parsed.data.groupName,
        description: parsed.data.description ?? null,
        eligibilityRequirements: parsed.data.eligibilityRequirements ?? null,
        nomineeType: parsed.data.nomineeType,
        sortOrder: parsed.data.sortOrder,
        active: parsed.data.active,
      },
    });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action: 'AWARD_CATEGORY_CREATE',
        entityType: 'AWARD_CATEGORY',
        entityId: created.id,
        summary: `Created category "${created.name}" (${created.groupName}).`,
        after: created,
        ipAddress,
        userAgent,
      },
      tx
    );
    return created;
  });

  return NextResponse.json({ category }, { status: 201 });
}

const patchCategorySchema = categorySchema.partial().extend({
  id: z.string().uuid(),
});

const patchEditionSchema = editionSchema.partial().extend({
  id: z.string().uuid(),
  type: z.literal('EDITION'),
});

export async function PATCH(request: NextRequest) {
  const guard = await requireAdminApi('awards:manage');
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json().catch(() => null);
  const { ipAddress, userAgent } = extractRequestMeta(request);

  if (body?.type === 'EDITION') {
    const parsed = patchEditionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const existing = await prisma.awardEdition.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return NextResponse.json({ error: 'Edition not found.' }, { status: 404 });

    const edition = await prisma.$transaction(async (tx) => {
      const next = await tx.awardEdition.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          eligibilityStart: parsed.data.eligibilityStart
            ? new Date(parsed.data.eligibilityStart)
            : existing.eligibilityStart,
          eligibilityEnd: parsed.data.eligibilityEnd
            ? new Date(parsed.data.eligibilityEnd)
            : existing.eligibilityEnd,
          votingOpensAt:
            parsed.data.votingOpensAt !== undefined
              ? parsed.data.votingOpensAt
                ? new Date(parsed.data.votingOpensAt)
                : null
              : existing.votingOpensAt,
          votingClosesAt: parsed.data.votingClosesAt
            ? new Date(parsed.data.votingClosesAt)
            : existing.votingClosesAt,
          votingManuallyClosed:
            parsed.data.votingManuallyClosed ?? existing.votingManuallyClosed,
        },
      });
      await recordAuditLog(
        {
          adminId: guard.auth.user.id,
          action: 'AWARD_EDITION_UPDATE',
          entityType: 'AWARD_EDITION',
          entityId: existing.id,
          summary: `Updated award edition "${next.name}".`,
          before: existing,
          after: next,
          ipAddress,
          userAgent,
        },
        tx
      );
      return next;
    });
    return NextResponse.json({ edition });
  }

  const parsed = patchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.awardCategory.findUnique({ where: { id: parsed.data.id } });
  if (!existing) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });

  const category = await prisma.$transaction(async (tx) => {
    const next = await tx.awardCategory.update({
      where: { id: existing.id },
      data: {
        slug: parsed.data.slug ?? existing.slug,
        name: parsed.data.name ?? existing.name,
        groupName: parsed.data.groupName ?? existing.groupName,
        description:
          parsed.data.description !== undefined ? parsed.data.description : existing.description,
        eligibilityRequirements:
          parsed.data.eligibilityRequirements !== undefined
            ? parsed.data.eligibilityRequirements
            : existing.eligibilityRequirements,
        nomineeType: parsed.data.nomineeType ?? existing.nomineeType,
        sortOrder: parsed.data.sortOrder ?? existing.sortOrder,
        active: parsed.data.active ?? existing.active,
      },
    });
    await recordAuditLog(
      {
        adminId: guard.auth.user.id,
        action:
          parsed.data.active !== undefined && parsed.data.active !== existing.active
            ? parsed.data.active
              ? 'AWARD_CATEGORY_ACTIVATE'
              : 'AWARD_CATEGORY_DEACTIVATE'
            : 'AWARD_CATEGORY_UPDATE',
        entityType: 'AWARD_CATEGORY',
        entityId: existing.id,
        summary: `Updated category "${next.name}" (active=${next.active}).`,
        before: existing,
        after: next,
        ipAddress,
        userAgent,
      },
      tx
    );
    return next;
  });

  return NextResponse.json({ category });
}

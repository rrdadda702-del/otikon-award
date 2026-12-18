import { NextRequest, NextResponse } from 'next/server';
import type { TrackType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition, recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const type = request.nextUrl.searchParams.get('type') || 'conflicts';
  const q = (request.nextUrl.searchParams.get('q') || '').trim();

  if (type === 'characters') {
    const items = await prisma.character.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
      orderBy: { popularity: 'desc' },
      take: 60,
      include: { anime: { take: 2, include: { anime: { select: { titleEnglish: true, titleRomaji: true } } } } },
    });
    return NextResponse.json({ items });
  }
  if (type === 'voice_actors') {
    const items = await prisma.voiceActor.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
      orderBy: { credits: { _count: 'desc' } },
      take: 60,
      include: { _count: { select: { credits: true } } },
    });
    return NextResponse.json({ items });
  }
  if (type === 'music') {
    const items = await prisma.musicTrack.findMany({
      where: q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { artist: { contains: q, mode: 'insensitive' } }] } : {},
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: { anime: { select: { id: true, titleEnglish: true, titleRomaji: true } } },
    });
    return NextResponse.json({ items });
  }
  if (type === 'studios') {
    const [studios, staff] = await Promise.all([
      prisma.studio.findMany({
        where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
        orderBy: { anime: { _count: 'desc' } },
        take: 40,
        include: { _count: { select: { anime: true } } },
      }),
      prisma.staff.findMany({
        where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
        orderBy: { credits: { _count: 'desc' } },
        take: 40,
        include: { _count: { select: { credits: true } } },
      }),
    ]);
    return NextResponse.json({ studios, staff });
  }
  if (type === 'categories') {
    const edition = await getOrCreate2026Edition();
    const categories = await prisma.awardCategory.findMany({
      where: { editionId: edition.id },
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { nominations: { where: { removedAt: null } }, votes: true } } },
    });
    return NextResponse.json({ categories });
  }

  // Default: verification conflicts & missing fields
  const [conflicts, missingCover, missingSynopsis, needsReview, needsReviewNominations] = await Promise.all([
    prisma.sourceRecord.findMany({
      where: { conflictFlag: true },
      take: 50,
      orderBy: { importedAt: 'desc' },
      include: { anime: { select: { id: true, titleEnglish: true, titleRomaji: true, aniListId: true, malId: true } } },
    }),
    prisma.anime.findMany({
      where: { coverImageUrl: null },
      take: 30,
      select: { id: true, aniListId: true, titleEnglish: true, titleRomaji: true },
    }),
    prisma.anime.findMany({
      where: { synopsis: null },
      take: 30,
      select: { id: true, aniListId: true, titleEnglish: true, titleRomaji: true },
    }),
    prisma.anime.findMany({
      where: { eligibility: { status: 'NEEDS_REVIEW' } },
      take: 40,
      include: { eligibility: true },
    }),
    prisma.nomination.findMany({
      where: { removedAt: null, verificationStatus: 'NEEDS_REVIEW' },
      orderBy: { category: { sortOrder: 'asc' } },
      include: { category: { select: { id: true, name: true, slug: true } } },
    }),
  ]);

  return NextResponse.json({ conflicts, missingCover, missingSynopsis, needsReview, needsReviewNominations });
}

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  if (body.entity === 'music') {
    const track = await prisma.musicTrack.create({
      data: {
        animeId: body.animeId || null,
        title: String(body.title || '').trim(),
        titleJapanese: body.titleJapanese || null,
        artist: body.artist || null,
        vocalist: body.vocalist || body.artist || null,
        composer: body.composer || null,
        lyricist: body.lyricist || null,
        arranger: body.arranger || null,
        musicLabel: body.musicLabel || null,
        trackType: (body.trackType || 'OPENING') as TrackType,
        officialVideoUrl: body.officialVideoUrl || null,
        officialStreamUrl: body.officialStreamUrl || null,
        sourceUrl: body.sourceUrl || null,
        verificationStatus: 'VERIFIED',
      },
    });
    await recordAdminAuditLog(auth.user.id, 'MUSIC_CREATED', 'MUSIC', track.id, { title: track.title });
    return NextResponse.json({ track }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unsupported entity create action' }, { status: 400 });
}

export async function PATCH(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();

  if (body.entity === 'category') {
    const updated = await prisma.awardCategory.update({
      where: { id: body.id },
      data: {
        ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
        ...(body.name ? { name: String(body.name) } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
    });
    await recordAdminAuditLog(auth.user.id, 'CATEGORY_UPDATED', 'CATEGORY', body.id, body);
    return NextResponse.json({ category: updated });
  }

  if (body.entity === 'character') {
    const updated = await prisma.character.update({
      where: { id: body.id },
      data: {
        ...(body.category ? { category: String(body.category) } : {}),
        ...(body.verificationStatus ? { verificationStatus: String(body.verificationStatus) } : {}),
        ...(typeof body.awardEligibility === 'boolean' ? { awardEligibility: body.awardEligibility } : {}),
      },
    });
    await recordAdminAuditLog(auth.user.id, 'CHARACTER_UPDATED', 'CHARACTER', body.id, body);
    return NextResponse.json({ character: updated });
  }

  if (body.entity === 'conflict') {
    const updated = await prisma.sourceRecord.update({
      where: { id: body.id },
      data: { conflictFlag: false, conflictReason: `Resolved by admin: ${body.resolution || 'Reviewed'}` },
    });
    await recordAdminAuditLog(auth.user.id, 'CONFLICT_RESOLVED', 'SOURCE_RECORD', body.id);
    return NextResponse.json({ record: updated });
  }

  if (body.entity === 'nomination_verify') {
    const updated = await prisma.nomination.update({
      where: { id: body.id },
      data: { verificationStatus: 'VERIFIED' },
    });
    await recordAdminAuditLog(auth.user.id, 'NOMINATION_VERIFIED', 'NOMINATION', body.id, { label: updated.nomineeLabel });
    return NextResponse.json({ nomination: updated });
  }

  return NextResponse.json({ error: 'Unsupported entity patch action' }, { status: 400 });
}

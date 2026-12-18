import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { recordAdminAuditLog, requireAdminUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const categoryId = request.nextUrl.searchParams.get('categoryId') || undefined;
  const nominations = await prisma.nomination.findMany({
    where: { removedAt: null, ...(categoryId ? { categoryId } : {}) },
    orderBy: [{ category: { sortOrder: 'asc' } }, { approvedAt: 'desc' }],
    take: 250,
    include: {
      category: { select: { id: true, name: true, nomineeType: true } },
      _count: { select: { votes: true } },
    },
  });

  return NextResponse.json({ nominations });
}

const createNomSchema = z.object({
  categoryId: z.string().uuid(),
  entityId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createNomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid nomination payload' }, { status: 400 });
  }

  const category = await prisma.awardCategory.findUnique({ where: { id: parsed.data.categoryId } });
  if (!category) return NextResponse.json({ error: 'Category not found' }, { status: 404 });

  let nomineeLabel = '';
  let nomineeSubtitle: string | null = null;
  let imageUrl: string | null = null;
  const fk: Record<string, string> = {};

  if (category.nomineeType === 'ANIME') {
    const a = await prisma.anime.findUnique({ where: { id: parsed.data.entityId } });
    if (!a) return NextResponse.json({ error: 'Anime not found' }, { status: 404 });
    nomineeLabel = a.titleEnglish || a.titleRomaji;
    nomineeSubtitle = `${a.format || 'Anime'} · ${a.releaseSeason || ''} ${a.releaseYear || 2026}`.trim();
    imageUrl = a.coverImageUrl;
    fk.animeId = a.id;
  } else if (category.nomineeType === 'CHARACTER') {
    const c = await prisma.character.findUnique({ where: { id: parsed.data.entityId } });
    if (!c) return NextResponse.json({ error: 'Character not found' }, { status: 404 });
    nomineeLabel = c.name;
    nomineeSubtitle = c.nameJapanese || c.category;
    imageUrl = c.imageUrl;
    fk.characterId = c.id;
  } else if (category.nomineeType === 'MUSIC') {
    const m = await prisma.musicTrack.findUnique({
      where: { id: parsed.data.entityId },
      include: { anime: { select: { coverImageUrl: true, titleEnglish: true, titleRomaji: true } } },
    });
    if (!m) return NextResponse.json({ error: 'Music track not found' }, { status: 404 });
    nomineeLabel = m.title;
    nomineeSubtitle = m.artist || m.anime?.titleEnglish || m.anime?.titleRomaji || m.trackType;
    imageUrl = m.coverImageUrl || m.anime?.coverImageUrl || null;
    fk.musicTrackId = m.id;
  } else if (category.nomineeType === 'STUDIO') {
    const s = await prisma.studio.findUnique({ where: { id: parsed.data.entityId } });
    if (!s) return NextResponse.json({ error: 'Studio not found' }, { status: 404 });
    nomineeLabel = s.name;
    nomineeSubtitle = 'Animation Studio';
    imageUrl = s.imageUrl;
    fk.studioId = s.id;
  } else if (category.nomineeType === 'PERSON') {
    const va = await prisma.voiceActor.findUnique({ where: { id: parsed.data.entityId } });
    if (va) {
      nomineeLabel = va.name;
      nomineeSubtitle = `${va.language} Voice Actor`;
      imageUrl = va.imageUrl;
      fk.voiceActorId = va.id;
    } else {
      const st = await prisma.staff.findUnique({ where: { id: parsed.data.entityId } });
      if (!st) return NextResponse.json({ error: 'Person not found' }, { status: 404 });
      nomineeLabel = st.name;
      nomineeSubtitle = st.primaryRole || 'Production Staff';
      imageUrl = st.imageUrl;
      fk.staffId = st.id;
    }
  }

  const nomination = await prisma.nomination.create({
    data: {
      categoryId: category.id,
      ...fk,
      nomineeLabel,
      nomineeSubtitle,
      imageUrl,
      approvedBy: auth.user.id,
    },
  });

  await recordAdminAuditLog(auth.user.id, 'NOMINATION_ADDED', 'NOMINATION', nomination.id, {
    categoryId: category.id,
    nomineeLabel,
  });

  return NextResponse.json({ nomination }, { status: 201 });
}

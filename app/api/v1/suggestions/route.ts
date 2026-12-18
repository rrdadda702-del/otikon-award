import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuthenticatedUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const suggestSchema = z
  .object({
    categoryId: z.string().uuid(),
    nomineeId: z.string().uuid().optional(),
    writeInName: z.string().trim().min(2).max(160).optional(),
    explanation: z.string().trim().max(800).optional(),
  })
  .refine((d) => Boolean(d.nomineeId || d.writeInName), {
    message: 'Select a nominee or enter a write-in name.',
  });

export async function POST(request: NextRequest) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  if (!auth.user.emailVerifiedAt) {
    return NextResponse.json({ error: 'Verify your email address before submitting nomination suggestions.' }, { status: 403 });
  }

  const rl = await checkRateLimit(`suggest:${auth.user.id}`, 30, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Suggestion rate limit reached. Please try again later.' }, { status: 429 });
  }

  const body = await request.json();
  const parsed = suggestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid suggestion data' }, { status: 400 });
  }

  const { categoryId, nomineeId: inputNomineeId, writeInName, explanation } = parsed.data;
  const category = await prisma.awardCategory.findUnique({ where: { id: categoryId } });
  if (!category || !category.active) {
    return NextResponse.json({ error: 'Selected award category is unavailable.' }, { status: 404 });
  }

  let nomineeId = inputNomineeId || '';
  let nomineeLabel = '';
  const fkData: {
    animeId?: string;
    characterId?: string;
    voiceActorId?: string;
    musicTrackId?: string;
    studioId?: string;
    staffId?: string;
  } = {};

  if (writeInName && !inputNomineeId) {
    if (category.nomineeType === 'PERSON') {
      const lang = category.slug.includes('english') ? 'ENGLISH' : 'JAPANESE';
      let va = await prisma.voiceActor.findFirst({
        where: { name: { equals: writeInName, mode: 'insensitive' } },
        select: { id: true, name: true },
      });
      if (!va) {
        va = await prisma.voiceActor.create({
          data: {
            name: writeInName,
            language: lang,
            dataSource: 'Community Write-In',
            verificationStatus: 'NEEDS_REVIEW',
          },
          select: { id: true, name: true },
        });
      }
      nomineeId = va.id;
      nomineeLabel = va.name;
      fkData.voiceActorId = va.id;
    } else {
      return NextResponse.json({ error: 'Free-text write-ins are enabled for voice acting categories.' }, { status: 400 });
    }
  } else if (category.nomineeType === 'ANIME') {
    const anime = await prisma.anime.findUnique({ where: { id: nomineeId }, select: { id: true, titleEnglish: true, titleRomaji: true } });
    if (!anime) return NextResponse.json({ error: 'Anime record not found.' }, { status: 404 });
    nomineeLabel = anime.titleEnglish || anime.titleRomaji;
    fkData.animeId = anime.id;
  } else if (category.nomineeType === 'CHARACTER') {
    const ch = await prisma.character.findUnique({ where: { id: nomineeId }, select: { id: true, name: true } });
    if (!ch) return NextResponse.json({ error: 'Character record not found.' }, { status: 404 });
    nomineeLabel = ch.name;
    fkData.characterId = ch.id;
  } else if (category.nomineeType === 'MUSIC') {
    const tr = await prisma.musicTrack.findUnique({ where: { id: nomineeId }, select: { id: true, title: true, artist: true } });
    if (!tr) return NextResponse.json({ error: 'Music track record not found.' }, { status: 404 });
    nomineeLabel = tr.artist ? `${tr.title} — ${tr.artist}` : tr.title;
    fkData.musicTrackId = tr.id;
  } else if (category.nomineeType === 'STUDIO') {
    const st = await prisma.studio.findUnique({ where: { id: nomineeId }, select: { id: true, name: true } });
    if (!st) return NextResponse.json({ error: 'Studio record not found.' }, { status: 404 });
    nomineeLabel = st.name;
    fkData.studioId = st.id;
  } else if (category.nomineeType === 'PERSON') {
    const va = await prisma.voiceActor.findUnique({ where: { id: nomineeId }, select: { id: true, name: true } });
    if (va) {
      nomineeLabel = va.name;
      fkData.voiceActorId = va.id;
    } else {
      const staff = await prisma.staff.findUnique({ where: { id: nomineeId }, select: { id: true, name: true } });
      if (!staff) return NextResponse.json({ error: 'Person record not found.' }, { status: 404 });
      nomineeLabel = staff.name;
      fkData.staffId = staff.id;
    }
  }

  // Prevent duplicate user suggestions or suggesting an already-approved nominee
  const existingSuggestion = await prisma.nominationSuggestion.findUnique({
    where: {
      userId_categoryId_nomineeId: {
        userId: auth.user.id,
        categoryId,
        nomineeId,
      },
    },
  });
  if (existingSuggestion) {
    return NextResponse.json({ error: 'You have already suggested this nominee for this category.' }, { status: 409 });
  }

  const existingNomination = await prisma.nomination.findFirst({
    where: {
      categoryId,
      removedAt: null,
      OR: [
        ...(fkData.animeId ? [{ animeId: fkData.animeId }] : []),
        ...(fkData.characterId ? [{ characterId: fkData.characterId }] : []),
        ...(fkData.voiceActorId ? [{ voiceActorId: fkData.voiceActorId }] : []),
        ...(fkData.musicTrackId ? [{ musicTrackId: fkData.musicTrackId }] : []),
        ...(fkData.studioId ? [{ studioId: fkData.studioId }] : []),
        ...(fkData.staffId ? [{ staffId: fkData.staffId }] : []),
      ],
    },
  });
  if (existingNomination) {
    return NextResponse.json({ error: 'This nominee is already an approved official nomination in this category.' }, { status: 409 });
  }

  const suggestion = await prisma.nominationSuggestion.create({
    data: {
      userId: auth.user.id,
      categoryId,
      nomineeType: category.nomineeType,
      nomineeId,
      ...fkData,
      nomineeLabel,
      explanation: explanation || null,
      status: 'PENDING',
    },
  });

  return NextResponse.json({ suggestion }, { status: 201 });
}

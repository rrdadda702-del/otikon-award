import { NextRequest, NextResponse } from 'next/server';
import { findAnimeByIdOrAniList } from '@/lib/anime-queries';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const anime = await findAnimeByIdOrAniList(id);
  if (!anime) {
    return NextResponse.json({ error: 'Anime not found.' }, { status: 404 });
  }
  return NextResponse.json({ anime });
}

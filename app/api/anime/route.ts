import { NextRequest, NextResponse } from 'next/server';
import { getAnimePage } from '@/lib/anilist';

const seasons = new Set(['WINTER', 'SPRING', 'SUMMER', 'FALL']);
const formats = new Set(['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC']);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Math.min(100, Number(params.get('page') || 1)));
  const seasonParam = (params.get('season') || '').toUpperCase();
  const formatParam = (params.get('format') || '').toUpperCase();
  const mode = params.get('mode') === 'continuing' ? 'continuing' : 'year';
  const season = seasons.has(seasonParam) ? seasonParam : undefined;
  const format = formats.has(formatParam) ? formatParam : undefined;

  try {
    const data = await getAnimePage({ page, perPage: 24, year: 2026, season, format, mode });
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=1800, stale-while-revalidate=43200' },
    });
  } catch (error) {
    console.error('AniList discovery error', error);
    return NextResponse.json({ error: 'Unable to retrieve anime data right now. Please try again shortly.' }, { status: 502 });
  }
}

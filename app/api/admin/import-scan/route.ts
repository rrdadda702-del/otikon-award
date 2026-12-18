import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta } from '@/lib/admin/audit';
import { runAniListImport } from '@/lib/admin/import';
import { VALID_FORMATS, VALID_SEASONS } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('import:run');
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
    }

    const seasonValue = String(body.season || '').toUpperCase();
    const formatValue = String(body.format || '').toUpperCase();
    const season = VALID_SEASONS.includes(seasonValue as (typeof VALID_SEASONS)[number])
      ? seasonValue
      : undefined;
    const format = VALID_FORMATS.includes(formatValue as (typeof VALID_FORMATS)[number])
      ? formatValue
      : undefined;
    const maxPages = Math.max(1, Math.min(10, Number(body.maxPages) || 3));
    const mode = body.mode === 'continuing' ? 'continuing' : 'year';
    const year = Math.max(1990, Math.min(2035, Number(body.year) || 2026));

    if (mode === 'continuing' && (season || format)) {
      return NextResponse.json(
        { error: 'Continuing scans cannot be combined with season or format filters.' },
        { status: 400 }
      );
    }

    const { ipAddress, userAgent } = extractRequestMeta(request);
    const result = await runAniListImport({
      season,
      format,
      mode,
      maxPages,
      persist: body.persist === true,
      year,
      adminId: guard.auth.user.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('OTIKON import scan failed', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'The AniList scan failed. Please try again later.' },
      { status: 502 }
    );
  }
}

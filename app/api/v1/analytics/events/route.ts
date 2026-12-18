import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { recordVisitorEvent } from '@/lib/analytics';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const eventSchema = z.object({
  path: z.string().min(1).max(300),
  entityType: z.string().max(40).optional(),
  entityId: z.string().max(80).optional(),
  referrer: z.string().max(400).optional(),
  sessionId: z.string().max(120).optional(),
});

export async function POST(request: NextRequest) {
  if (request.headers.get('dnt') === '1') {
    return NextResponse.json({ recorded: false, dnt: true });
  }

  const clientKey = getClientIdentifier(request);
  const rl = await checkRateLimit(`analytics:${clientKey}`, 120, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ recorded: false }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid analytics event' }, { status: 400 });
    }

    const user = await getSessionUser();
    const ua = request.headers.get('user-agent') || '';
    const sessionSeed = parsed.data.sessionId || `${clientKey}:${ua.slice(0, 40)}`;
    const visitorSeed = `${clientKey}:${ua.slice(0, 60)}`;
    const region = request.headers.get('x-vercel-ip-country') || request.headers.get('cf-ipcountry') || null;

    await recordVisitorEvent({
      sessionSeed,
      visitorSeed,
      userId: user?.id || null,
      path: parsed.data.path,
      entityType: parsed.data.entityType || null,
      entityId: parsed.data.entityId || null,
      referrer: parsed.data.referrer || null,
      userAgent: ua,
      region,
    });

    return NextResponse.json({ recorded: true });
  } catch {
    return NextResponse.json({ recorded: false }, { status: 400 });
  }
}

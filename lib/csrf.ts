import { NextRequest, NextResponse } from 'next/server';
import { getSiteUrl } from '@/lib/utils';

export function verifyCsrfOrigin(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return null;
  }

  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const forwardedHost = request.headers.get('x-forwarded-host');
  const siteUrl = getSiteUrl();

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHosts = new Set<string>([
        new URL(siteUrl).host,
        'otikon-award.vercel.app',
        'otikon.vercel.app',
      ]);
      if (process.env.VERCEL_URL) expectedHosts.add(process.env.VERCEL_URL);
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        expectedHosts.add(process.env.VERCEL_PROJECT_PRODUCTION_URL);
      }
      if (host) expectedHosts.add(host);
      if (forwardedHost) {
        for (const h of forwardedHost.split(',')) {
          const trimmed = h.trim();
          if (trimmed) expectedHosts.add(trimmed);
        }
      }
      if (!expectedHosts.has(originHost)) {
        return NextResponse.json(
          { error: 'Cross-site request rejected (CSRF origin mismatch).' },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    }
  }

  return null;
}

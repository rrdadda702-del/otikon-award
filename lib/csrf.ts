import { NextRequest, NextResponse } from 'next/server';

export function verifyCsrfOrigin(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return null;
  }

  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const forwardedHost = request.headers.get('x-forwarded-host');
  const siteUrl = process.env.SITE_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHosts = new Set<string>([new URL(siteUrl).host]);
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

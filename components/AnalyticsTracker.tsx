'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    try {
      let sessionId = sessionStorage.getItem('otikon_sid');
      if (!sessionId) {
        sessionId = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2);
        sessionStorage.setItem('otikon_sid', sessionId);
      }

      let entityType: string | undefined;
      let entityId: string | undefined;
      const animeMatch = pathname.match(/^\/anime\/([^/]+)$/);
      const charMatch = pathname.match(/^\/characters\/([^/]+)$/);
      if (animeMatch) {
        entityType = 'ANIME';
        entityId = animeMatch[1];
      } else if (charMatch) {
        entityType = 'CHARACTER';
        entityId = charMatch[1];
      }

      fetch('/api/v1/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: pathname,
          entityType,
          entityId,
          referrer: document.referrer || undefined,
          sessionId,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore analytics errors in restricted browsers
    }
  }, [pathname]);

  return null;
}

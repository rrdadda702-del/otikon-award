import type { DeviceCategory } from '@prisma/client';
import { prisma } from './prisma';
import { hashAnalyticsKey } from './crypto';

export function detectDeviceCategory(ua: string): DeviceCategory {
  if (!ua) return 'UNKNOWN';
  if (/bot|crawler|spider|slurp|curl|wget|python-requests/i.test(ua)) return 'BOT';
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'TABLET';
  if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'MOBILE';
  if (/mozilla|chrome|safari|firefox|edge|opera/i.test(ua)) return 'DESKTOP';
  return 'UNKNOWN';
}

export function detectBrowserCategory(ua: string): string {
  if (!ua) return 'Unknown';
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\//i.test(ua) || /opera/i.test(ua)) return 'Opera';
  if (/chrome\//i.test(ua) || /crios\//i.test(ua)) return 'Chrome';
  if (/firefox\//i.test(ua) || /fxios\//i.test(ua)) return 'Firefox';
  if (/safari\//i.test(ua)) return 'Safari';
  if (/bot|crawler|spider/i.test(ua)) return 'Bot';
  return 'Other';
}

export function normalizeReferrer(ref?: string | null): string | null {
  if (!ref) return null;
  try {
    const url = new URL(ref);
    return url.hostname;
  } catch {
    return null;
  }
}

export async function recordVisitorEvent(params: {
  sessionSeed: string;
  visitorSeed: string;
  userId?: string | null;
  path: string;
  entityType?: string | null;
  entityId?: string | null;
  referrer?: string | null;
  userAgent?: string;
  region?: string | null;
  isTestData?: boolean;
}) {
  const ua = params.userAgent || '';
  const sessionKeyHash = hashAnalyticsKey(`sess:${params.sessionSeed}`);
  const visitorKeyHash = hashAnalyticsKey(`vis:${params.visitorSeed}`);
  const deviceCategory = detectDeviceCategory(ua);
  const browserCategory = detectBrowserCategory(ua);

  const event = await prisma.visitorEvent.create({
    data: {
      sessionKeyHash,
      visitorKeyHash,
      userId: params.userId || null,
      path: params.path.slice(0, 300),
      entityType: params.entityType || null,
      entityId: params.entityId || null,
      referrer: normalizeReferrer(params.referrer),
      deviceCategory,
      browserCategory,
      region: params.region ? params.region.slice(0, 64) : null,
      isTestData: Boolean(params.isTestData),
    },
  });

  if (!params.isTestData) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    await prisma.analyticsDaily.upsert({
      where: { date: today },
      create: { date: today, pageViews: 1 },
      update: { pageViews: { increment: 1 } },
    });
  }

  return event;
}

export function getDateRangeFromFilter(filter: string | null, startParam?: string | null, endParam?: string | null) {
  const now = new Date();
  let end = new Date(now);
  let start = new Date(now);

  switch (filter) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setHours(23, 59, 59, 999);
      break;
    case '7d':
      start.setDate(start.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      break;
    case 'custom': {
      const s = startParam ? new Date(startParam) : new Date(now.getTime() - 30 * 86400000);
      const e = endParam ? new Date(endParam) : now;
      start = Number.isNaN(s.getTime()) ? new Date(now.getTime() - 30 * 86400000) : s;
      end = Number.isNaN(e.getTime()) ? now : e;
      end.setHours(23, 59, 59, 999);
      break;
    }
    case '30d':
    default:
      start.setDate(start.getDate() - 30);
      start.setHours(0, 0, 0, 0);
      break;
  }

  return { start, end };
}

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getSiteUrl(): string {
  const configured = process.env.SITE_URL || process.env.NEXTAUTH_URL;
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://otikon-award.vercel.app'
    : 'http://localhost:3000';
}

export function cleanDescription(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatISTDate(dateInput?: Date | string | null): string {
  if (!dateInput) return 'TBA';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(d) + ' IST';
}

export function isSpoilerText(text?: string | null): boolean {
  if (!text) return false;
  return /~!|spoiler/i.test(text);
}

export function stripSpoilers(text?: string | null): { visible: string; hasSpoilers: boolean } {
  if (!text) return { visible: '', hasSpoilers: false };
  const hasSpoilers = /~!([\s\S]*?)!~/g.test(text);
  const visible = cleanDescription(text.replace(/~!([\s\S]*?)!~/g, '[Spoiler hidden]'));
  return { visible, hasSpoilers };
}

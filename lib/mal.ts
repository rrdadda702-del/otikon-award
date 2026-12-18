import { logWarn } from './logger';

export type MalAnimeTheme = {
  id: number;
  anime_id: number;
  text: string;
};

export type MalAnimeRecord = {
  id: number;
  title: string;
  alternative_titles?: {
    synonyms?: string[];
    en?: string;
    ja?: string;
  };
  start_date?: string;
  end_date?: string;
  mean?: number;
  num_episodes?: number;
  status?: string;
  media_type?: string;
  rating?: string;
  studios?: { id: number; name: string }[];
  opening_themes?: MalAnimeTheme[];
  ending_themes?: MalAnimeTheme[];
};

export function isMalConfigured(): boolean {
  return Boolean(process.env.MAL_CLIENT_ID && process.env.MAL_CLIENT_ID.trim().length > 0);
}

export async function fetchMalAnimeById(malId: number): Promise<MalAnimeRecord | null> {
  const clientId = process.env.MAL_CLIENT_ID?.trim();
  if (!clientId) return null;

  try {
    const fields =
      'id,title,alternative_titles,start_date,end_date,mean,num_episodes,status,media_type,rating,studios,opening_themes,ending_themes';
    const res = await fetch(`https://api.myanimelist.net/v2/anime/${malId}?fields=${fields}`, {
      headers: {
        'X-MAL-CLIENT-ID': clientId,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    });

    if (!res.ok) {
      logWarn('mal.fetch_failed', { malId, status: res.status });
      return null;
    }

    return (await res.json()) as MalAnimeRecord;
  } catch (err) {
    logWarn('mal.fetch_error', { malId, message: err instanceof Error ? err.message : 'unknown' });
    return null;
  }
}

export function parseMalThemeText(raw: string): { title: string; artist: string | null; episodesNote: string | null } {
  // Typical MAL format: "#1: \"Song Title\" by Artist Name (eps 1-12)"
  const cleaned = raw.replace(/^#\d+:\s*/, '').trim();
  const epMatch = cleaned.match(/\(([^)]*ep[^)]*)\)\s*$/i);
  const episodesNote = epMatch ? epMatch[1].trim() : null;
  const withoutEps = epMatch ? cleaned.slice(0, epMatch.index).trim() : cleaned;
  const byMatch = withoutEps.match(/^["“]?(.+?)["”]?\s+by\s+(.+)$/i);
  if (byMatch) {
    return {
      title: byMatch[1].replace(/^["“]|["”]$/g, '').trim(),
      artist: byMatch[2].trim(),
      episodesNote,
    };
  }
  return {
    title: withoutEps.replace(/^["“]|["”]$/g, '').trim(),
    artist: null,
    episodesNote,
  };
}

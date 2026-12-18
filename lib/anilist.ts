import dns from 'node:dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore in edge/browser environments
}

export type AniListFuzzyDate = {
  year?: number | null;
  month?: number | null;
  day?: number | null;
};

export type AniListVoiceActor = {
  id: number;
  name: { full: string; native?: string | null };
  languageV2?: string | null;
  image?: { large?: string | null; medium?: string | null } | null;
  description?: string | null;
};

export type AniListCharacterEdge = {
  role: string;
  node: {
    id: number;
    name: { full: string; native?: string | null; alternative?: string[] | null };
    image?: { large?: string | null; medium?: string | null } | null;
    description?: string | null;
    gender?: string | null;
    age?: string | null;
    favourites?: number | null;
  };
  voiceActors?: AniListVoiceActor[] | null;
};

export type AniListStaffEdge = {
  role: string;
  node: {
    id: number;
    name: { full: string; native?: string | null };
    image?: { large?: string | null; medium?: string | null } | null;
    description?: string | null;
    primaryOccupations?: string[] | null;
  };
};

export type AniListStudioEdge = {
  isMain: boolean;
  node: {
    id: number;
    name: string;
    isAnimationStudio: boolean;
    siteUrl?: string | null;
  };
};

export type AniListRelationEdge = {
  relationType: string;
  node: {
    id: number;
    idMal?: number | null;
    title: { english?: string | null; romaji: string };
    format?: string | null;
    seasonYear?: number | null;
    coverImage?: { large?: string | null } | null;
  };
};

export type Anime = {
  id: number;
  idMal?: number | null;
  title: { english?: string | null; romaji: string; native?: string | null };
  synonyms?: string[] | null;
  description?: string | null;
  format?: string | null;
  status?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  startDate?: AniListFuzzyDate | null;
  endDate?: AniListFuzzyDate | null;
  episodes?: number | null;
  duration?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  isAdult?: boolean | null;
  source?: string | null;
  countryOfOrigin?: string | null;
  siteUrl?: string | null;
  genres: string[];
  tags?: { name: string; isMediaSpoiler?: boolean | null }[] | null;
  trailer?: { id?: string | null; site?: string | null } | null;
  externalLinks?: { url: string; site: string; type?: string | null }[] | null;
  coverImage: { extraLarge?: string; large?: string; color?: string };
  bannerImage?: string | null;
  studios?: { edges: AniListStudioEdge[] } | null;
  staff?: { edges: AniListStaffEdge[] } | null;
  characters?: { edges: AniListCharacterEdge[] } | null;
  relations?: { edges: AniListRelationEdge[] } | null;
  airingSchedule?: { nodes: { episode: number; airingAt: number }[] } | null;
};

export type AnimeDiscoveryOptions = {
  page?: number;
  perPage?: number;
  year?: number;
  season?: string;
  format?: string;
  mode?: 'year' | 'continuing' | 'date_range' | 'delayed';
  startDateGreater?: number;
  startDateLesser?: number;
  includeRichDetails?: boolean;
};

const LIGHT_MEDIA_FIELDS = `
  id idMal
  title { english romaji native }
  synonyms
  description(asHtml: false)
  format status season seasonYear
  startDate { year month day }
  endDate { year month day }
  episodes duration averageScore popularity isAdult source siteUrl
  genres
  coverImage { extraLarge large color }
  bannerImage
`;

const RICH_MEDIA_FIELDS = `
  ${LIGHT_MEDIA_FIELDS}
  tags { name isMediaSpoiler }
  trailer { id site }
  externalLinks { url site type }
  studios { edges { isMain node { id name isAnimationStudio siteUrl } } }
  staff(perPage: 12, sort: [RELEVANCE, ID]) {
    edges {
      role
      node { id name { full native } image { large } description primaryOccupations }
    }
  }
  characters(perPage: 12, sort: [ROLE, FAVOURITES_DESC]) {
    edges {
      role
      node { id name { full native alternative } image { large } description gender age favourites }
      voiceActors(sort: [RELEVANCE, ID]) {
        id name { full native } languageV2 image { large } description
      }
    }
  }
  relations {
    edges {
      relationType
      node { id idMal title { english romaji } format seasonYear coverImage { large } }
    }
  }
  airingSchedule(perPage: 25) {
    nodes { episode airingAt }
  }
`;

export async function aniListGraphQL<T = unknown>(query: string, variables: Record<string, unknown>, retries = 3): Promise<T> {
  const endpoint = process.env.ANILIST_GRAPHQL_URL || 'https://graphql.anilist.co';
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'OtikonAward/1.0 (+https://otikonaward.local)',
        },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(25000),
        cache: 'no-store',
      });

      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after') || '5');
        await new Promise((r) => setTimeout(r, Math.min(30000, retryAfter * 1000)));
        continue;
      }

      if (!response.ok) {
        throw new Error(`AniList HTTP ${response.status}`);
      }

      const json = await response.json();
      if (json.errors?.length) {
        throw new Error(json.errors[0].message || 'AniList GraphQL error');
      }
      return json.data as T;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1200 * Math.pow(2, attempt)));
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('AniList request failed');
}

export async function getAnimePage(options: AnimeDiscoveryOptions = {}) {
  const {
    page = 1,
    perPage = 24,
    year = 2026,
    season,
    format,
    mode = 'year',
    startDateGreater,
    startDateLesser,
    includeRichDetails = false,
  } = options;

  const fields = includeRichDetails ? RICH_MEDIA_FIELDS : LIGHT_MEDIA_FIELDS;
  const query = `query (
    $page: Int, $perPage: Int, $seasonYear: Int, $season: MediaSeason,
    $formatIn: [MediaFormat], $statusIn: [MediaStatus],
    $startDateGreater: FuzzyDateInt, $startDateLesser: FuzzyDateInt
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { currentPage hasNextPage total }
      media(
        type: ANIME,
        seasonYear: $seasonYear,
        season: $season,
        format_in: $formatIn,
        status_in: $statusIn,
        startDate_greater: $startDateGreater,
        startDate_lesser: $startDateLesser,
        isAdult: false,
        sort: POPULARITY_DESC
      ) {
        ${fields}
      }
    }
  }`;

  const variables: Record<string, unknown> = {
    page,
    perPage,
    seasonYear: mode === 'year' ? year : undefined,
    season: mode === 'year' ? season : undefined,
    formatIn: format ? [format] : undefined,
    statusIn: mode === 'continuing' ? ['RELEASING'] : mode === 'delayed' ? ['NOT_YET_RELEASED'] : undefined,
    startDateGreater: mode === 'date_range' ? startDateGreater : undefined,
    startDateLesser: mode === 'date_range' ? startDateLesser : undefined,
  };

  const data = await aniListGraphQL<{
    Page: {
      pageInfo: { currentPage: number; hasNextPage: boolean; total: number };
      media: Anime[];
    };
  }>(query, variables);

  return data.Page;
}

export async function getAnimeById(id: number): Promise<Anime | null> {
  const query = `query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${RICH_MEDIA_FIELDS}
    }
  }`;
  const data = await aniListGraphQL<{ Media: Anime | null }>(query, { id });
  return data.Media;
}

export function fuzzyDateToDate(d?: AniListFuzzyDate | null): Date | null {
  if (!d?.year) return null;
  const month = (d.month || 1) - 1;
  const day = d.day || 1;
  return new Date(Date.UTC(d.year, month, day));
}

import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { aniListGraphQL, type Anime } from '../lib/anilist';
import { persistRichAnimeRecord } from '../lib/importer';

// Verified 2026 Anime AniList IDs across Winter/Spring/Summer/Fall 2026, Movies, ONAs & Specials
const CORE_2026_ANILIST_IDS: number[] = [
  // User Research Pool (15 verified 2026 + Blue Lock check)
  172463, // JUJUTSU KAISEN Season 3: The Culling Game Part 1
  182255, // Frieren: Beyond Journey's End Season 2
  182587, // OSHI NO KO Season 3
  166613, // Hell's Paradise Season 2
  179062, // Fire Force Season 3 Part 2
  147105, // Witch Hat Atelier
  173172, // Dorohedoro Season 2
  199221, // Dr. STONE SCIENCE FUTURE Cour 3
  163144, // TRIGUN STARGAZE
  166617, // Fate/strange Fake
  189275, // Medalist Season 2
  166521, // Golden Kamuy Final Season
  185753, // MF GHOST Season 3
  189046, // Re:ZERO Season 4
  178789, // Mushoku Tensei Season 3

  // Additional Major 2026 TV, ONA, Original & Sequel Releases
  167152, // Sentenced to Be a Hero
  103303, // Sparks of Tomorrow
  177699, // THE GHOST IN THE SHELL
  195516, // The Apothecary Diaries Season 3
  189123, // Blue Box Season 2
  195539, // Cyberpunk: Edgerunners 2
  195604, // Black Clover Season 2
  191832, // Link Click Season 3
  182205, // That Time I Got Reincarnated as a Slime Season 4
  135865, // Saga of Tanya the Evil Season 2
  199111, // Grand Blue Dreaming Season 3
  209872, // Ranma 1/2 (2024) Season 3

  // 2026 Movies & Originals
  182206, // Slime Movie: Tears of the Azure Sea
  143103, // Witch on the Holy Night
  199340, // Rascal Does Not Dream of a Dear Friend
  200929, // The Apothecary Diaries: The Late Lady's Treasure
];

const ENRICH_QUERY = `query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id idMal
    title { english romaji native }
    synonyms
    description(asHtml: false)
    format status season seasonYear
    startDate { year month day }
    endDate { year month day }
    episodes duration averageScore popularity isAdult source siteUrl
    genres
    tags { name isMediaSpoiler }
    trailer { id site }
    externalLinks { url site type }
    coverImage { extraLarge large color }
    bannerImage
    studios { edges { isMain node { id name isAnimationStudio siteUrl } } }
    staff(perPage: 20, sort: [RELEVANCE, ID]) {
      edges {
        role
        node { id name { full native } image { large } description primaryOccupations }
      }
    }
    characters(perPage: 25, sort: [ROLE, FAVOURITES_DESC]) {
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
  }
}`;

async function main() {
  const job = await prisma.importJob.create({
    data: {
      source: 'AniList Core 2026 Deep Enrich',
      mode: 'core_2026_enrich',
      requestedPages: CORE_2026_ANILIST_IDS.length,
      pagesScanned: 0,
      sourceTotal: CORE_2026_ANILIST_IDS.length,
      importedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      status: 'RUNNING',
    },
  });

  let updated = 0;
  let created = 0;
  for (let i = 0; i < CORE_2026_ANILIST_IDS.length; i++) {
    const aniId = CORE_2026_ANILIST_IDS[i];
    try {
      const res = await aniListGraphQL<{ Media: Anime | null }>(ENRICH_QUERY, { id: aniId });
      if (res.Media) {
        const stats = await persistRichAnimeRecord(res.Media, job.id);
        if (stats.created) created++;
        if (stats.updated) updated++;
        console.log(`[${i + 1}/${CORE_2026_ANILIST_IDS.length}] Enriched: ${res.Media.title.english || res.Media.title.romaji} (${res.Media.characters?.edges?.length || 0} chars)`);
      }
    } catch (err) {
      console.error(`Failed AniList ${aniId}:`, err instanceof Error ? err.message : err);
    }
    await new Promise((r) => setTimeout(r, 450));
  }

  await prisma.importJob.update({
    where: { id: job.id },
    data: {
      pagesScanned: CORE_2026_ANILIST_IDS.length,
      importedCount: created + updated,
      createdCount: created,
      updatedCount: updated,
      status: 'COMPLETED',
      completedAt: new Date(),
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });

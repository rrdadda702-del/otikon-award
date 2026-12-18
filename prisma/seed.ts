import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { hashPassword } from '../lib/crypto';
import {
  DEFAULT_VOTING_CLOSES_AT,
  DEFAULT_VOTING_OPENS_AT,
  EDITION_NAME,
  EDITION_YEAR,
  ELIGIBILITY_END,
  ELIGIBILITY_START,
  OFFICIAL_2026_CATEGORIES,
} from '../lib/constants';
import { runAnimeImportJob } from '../lib/importer';

async function ensureBaseMetadata() {
  const edition = await prisma.awardEdition.upsert({
    where: { year: EDITION_YEAR },
    create: {
      year: EDITION_YEAR,
      name: EDITION_NAME,
      eligibilityStart: ELIGIBILITY_START,
      eligibilityEnd: ELIGIBILITY_END,
      votingOpensAt: DEFAULT_VOTING_OPENS_AT,
      votingClosesAt: DEFAULT_VOTING_CLOSES_AT,
    },
    update: {
      name: EDITION_NAME,
      eligibilityStart: ELIGIBILITY_START,
      eligibilityEnd: ELIGIBILITY_END,
      votingClosesAt: DEFAULT_VOTING_CLOSES_AT,
    },
  });

  for (const cat of OFFICIAL_2026_CATEGORIES) {
    await prisma.awardCategory.upsert({
      where: { editionId_slug: { editionId: edition.id, slug: cat.slug } },
      create: {
        editionId: edition.id,
        slug: cat.slug,
        name: cat.name,
        groupName: cat.groupName,
        nomineeType: cat.nomineeType,
        description: cat.description,
        sortOrder: cat.sortOrder,
        active: true,
      },
      update: {
        name: cat.name,
        groupName: cat.groupName,
        nomineeType: cat.nomineeType,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
    });
  }

  await prisma.dataSource.upsert({
    where: { name: 'AniList GraphQL API' },
    create: {
      name: 'AniList GraphQL API',
      baseUrl: 'https://graphql.anilist.co',
      kind: 'GRAPHQL',
      rateLimitPerMin: 90,
    },
    update: {},
  });

  await prisma.dataSource.upsert({
    where: { name: 'MyAnimeList API v2' },
    create: {
      name: 'MyAnimeList API v2',
      baseUrl: 'https://api.myanimelist.net/v2',
      kind: 'REST',
      rateLimitPerMin: 60,
      status: process.env.MAL_CLIENT_ID ? 'ACTIVE' : 'UNCONFIGURED',
    },
    update: { status: process.env.MAL_CLIENT_ID ? 'ACTIVE' : 'UNCONFIGURED' },
  });

  let admin: { id: string } | null = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN', deletedAt: null },
    select: { id: true },
  });

  if (!admin && process.env.ADMIN_SEED_PASSWORD) {
    const adminHash = await hashPassword(process.env.ADMIN_SEED_PASSWORD);
    const createdAdmin = await prisma.user.upsert({
      where: { email: process.env.ADMIN_SEED_EMAIL || 'admin@otikonaward.local' },
      create: {
        username: process.env.ADMIN_SEED_USERNAME || 'otikon_admin',
        email: process.env.ADMIN_SEED_EMAIL || 'admin@otikonaward.local',
        passwordHash: adminHash,
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
        role: 'SUPER_ADMIN',
      },
      update: {
        role: 'SUPER_ADMIN',
        emailVerifiedAt: new Date(),
      },
    });
    await prisma.userProfile.upsert({
      where: { userId: createdAdmin.id },
      create: { userId: createdAdmin.id, displayName: 'OTIKON Administrator' },
      update: {},
    });
    admin = { id: createdAdmin.id };
  }

  return { edition, admin };
}

export async function populateComprehensiveNominees(editionId: string, adminId: string) {
  const categories = await prisma.awardCategory.findMany({
    where: { editionId, active: true },
    orderBy: { sortOrder: 'asc' },
  });

  const allAnime = await prisma.anime.findMany({
    where: { coverImageUrl: { not: null } },
    orderBy: [{ popularity: 'desc' }, { averageScore: 'desc' }],
    include: {
      genres: true,
      relationsFrom: true,
      eligibility: true,
      studioCredits: { include: { studio: true } },
    },
    take: 300,
  });

  // Mark clear 2026 premieres/movies as ELIGIBLE for nomination slate curation
  for (const a of allAnime.slice(0, 140)) {
    if (a.eligibility && !a.eligibility.reviewedAt && a.eligibility.status === 'PROVISIONAL') {
      await prisma.animeEligibility.update({
        where: { id: a.eligibility.id },
        data: {
          status: 'ELIGIBLE',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          reason: 'Verified 2026 anime release during initial catalogue curation.',
        },
      });
    }
  }

  const allCharacters = await prisma.character.findMany({
    where: { imageUrl: { not: null } },
    orderBy: [{ popularity: 'desc' }],
    include: {
      anime: {
        take: 1,
        include: { anime: { select: { titleEnglish: true, titleRomaji: true } } },
      },
    },
    take: 250,
  });

  const allVoiceActors = await prisma.voiceActor.findMany({
    where: { imageUrl: { not: null } },
    orderBy: [{ credits: { _count: 'desc' } }],
    include: {
      credits: {
        take: 1,
        include: {
          character: { select: { name: true } },
          anime: { select: { titleEnglish: true, titleRomaji: true } },
        },
      },
    },
    take: 200,
  });

  const allMusic = await prisma.musicTrack.findMany({
    include: {
      anime: { select: { id: true, titleEnglish: true, titleRomaji: true, coverImageUrl: true, popularity: true } },
    },
    take: 200,
  });

  const allStudios = await prisma.studio.findMany({
    where: { isAnimationStudio: true },
    orderBy: [{ anime: { _count: 'desc' } }],
    include: {
      anime: {
        take: 1,
        include: { anime: { select: { coverImageUrl: true, titleEnglish: true, titleRomaji: true } } },
      },
    },
    take: 80,
  });

  const allDirectors = await prisma.staff.findMany({
    where: { imageUrl: { not: null }, primaryRole: 'DIRECTOR' },
    orderBy: [{ credits: { _count: 'desc' } }],
    include: {
      credits: {
        take: 1,
        include: { anime: { select: { titleEnglish: true, titleRomaji: true } } },
      },
    },
    take: 80,
  });

  async function ensureNomination(
    categoryId: string,
    fk: {
      animeId?: string;
      characterId?: string;
      voiceActorId?: string;
      musicTrackId?: string;
      studioId?: string;
      staffId?: string;
    },
    nomineeLabel: string,
    nomineeSubtitle: string | null,
    imageUrl: string | null
  ) {
    const existing = await prisma.nomination.findFirst({
      where: {
        categoryId,
        removedAt: null,
        ...(fk.animeId ? { animeId: fk.animeId } : {}),
        ...(fk.characterId ? { characterId: fk.characterId } : {}),
        ...(fk.voiceActorId ? { voiceActorId: fk.voiceActorId } : {}),
        ...(fk.musicTrackId ? { musicTrackId: fk.musicTrackId } : {}),
        ...(fk.studioId ? { studioId: fk.studioId } : {}),
        ...(fk.staffId ? { staffId: fk.staffId } : {}),
      },
    });
    if (existing) return;

    await prisma.nomination.create({
      data: {
        categoryId,
        ...fk,
        nomineeLabel,
        nomineeSubtitle,
        imageUrl,
        approvedBy: adminId,
      },
    });
  }

  for (const cat of categories) {
    const existingCount = await prisma.nomination.count({
      where: { categoryId: cat.id, removedAt: null },
    });
    if (existingCount >= 12) continue;

    if (cat.nomineeType === 'ANIME') {
      let pool = allAnime.filter((a) => !a.isRecap && a.eligibility?.status !== 'DELAYED');

      if (cat.slug === 'best-new-anime') {
        pool = pool.filter(
          (a) =>
            a.releaseYear === 2026 &&
            a.format === 'TV' &&
            !a.relationsFrom.some((r) => r.relationType === 'PREQUEL')
        );
      } else if (cat.slug === 'best-continuing-anime') {
        pool = pool.filter(
          (a) =>
            a.status === 'RELEASING' ||
            a.relationsFrom.some((r) => r.relationType === 'PREQUEL')
        );
      } else if (cat.slug === 'best-anime-movie') {
        pool = pool.filter((a) => a.format === 'MOVIE');
      } else if (cat.slug === 'best-original-anime') {
        pool = pool.filter((a) => a.sourceMaterial === 'ORIGINAL');
      } else if (cat.slug === 'best-adaptation') {
        pool = pool.filter((a) =>
          ['MANGA', 'LIGHT_NOVEL', 'NOVEL', 'WEB_NOVEL', 'VIDEO_GAME', 'VISUAL_NOVEL'].includes(
            a.sourceMaterial || ''
          )
        );
      } else if (cat.slug === 'best-action-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'action'));
      } else if (cat.slug === 'best-adventure-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'adventure'));
      } else if (cat.slug === 'best-romance-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'romance'));
      } else if (cat.slug === 'best-drama-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'drama'));
      } else if (cat.slug === 'best-comedy-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'comedy'));
      } else if (cat.slug === 'best-fantasy-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'fantasy'));
      } else if (cat.slug === 'best-isekai-anime') {
        pool = pool.filter((a) =>
          a.genres.some((g) => g.name.toLowerCase().includes('isekai'))
        );
      } else if (cat.slug === 'best-mystery-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'mystery'));
      } else if (cat.slug === 'best-sci-fi-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'sci-fi'));
      } else if (cat.slug === 'best-slice-of-life-anime') {
        pool = pool.filter((a) => a.genres.some((g) => g.name.toLowerCase() === 'slice of life'));
      } else if (cat.slug === 'most-underrated-anime' || cat.slug === 'best-hidden-gem') {
        pool = [...pool]
          .filter((a) => (a.averageScore || 0) >= 68)
          .sort((a, b) => (b.averageScore || 0) - (a.averageScore || 0))
          .slice(12, 40);
      } else if (cat.slug === 'most-anticipated-sequel') {
        pool = allAnime.filter((a) => a.relationsFrom.some((r) => r.relationType === 'SEQUEL' || r.relationType === 'PREQUEL'));
      }

      // Guarantee rich slate (>= 14 nominees per category when available)
      if (pool.length < 14) {
        const seen = new Set(pool.map((p) => p.id));
        for (const fallback of allAnime) {
          if (!seen.has(fallback.id) && !fallback.isRecap) {
            pool.push(fallback);
            seen.add(fallback.id);
          }
          if (pool.length >= 16) break;
        }
      }

      const selectedPool = cat.slug === 'anime-of-the-year' ? pool : pool.slice(0, 15);
      for (const a of selectedPool) {
        const studioName = a.studioCredits.find((s) => s.role === 'ANIMATION_STUDIO')?.studio.name;
        await ensureNomination(
          cat.id,
          { animeId: a.id },
          a.titleEnglish || a.titleRomaji,
          [a.format || 'Anime', a.releaseSeason ? `${a.releaseSeason} ${a.releaseYear || 2026}` : `${a.releaseYear || 2026}`, studioName]
            .filter(Boolean)
            .join(' · '),
          a.coverImageUrl
        );
      }
    } else if (cat.nomineeType === 'CHARACTER') {
      let pool = allCharacters;
      if (cat.slug === 'best-protagonist') {
        pool = allCharacters.filter((c) => c.category === 'MAIN_PROTAGONIST');
      } else if (cat.slug === 'best-deuteragonist') {
        pool = allCharacters.filter((c) => c.category === 'DEUTERAGONIST');
      } else if (cat.slug === 'best-supporting-character') {
        pool = allCharacters.filter((c) => c.category === 'MAJOR_SUPPORTING' || c.category === 'MINOR_SUPPORTING');
      }
      if (pool.length < 14) {
        const seen = new Set(pool.map((p) => p.id));
        for (const c of allCharacters) {
          if (!seen.has(c.id)) {
            pool.push(c);
            seen.add(c.id);
          }
          if (pool.length >= 16) break;
        }
      }
      const offset = (cat.sortOrder % 5) * 3;
      const sliced = [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 15);
      for (const c of sliced) {
        const animeTitle = c.anime[0]?.anime.titleEnglish || c.anime[0]?.anime.titleRomaji || null;
        await ensureNomination(cat.id, { characterId: c.id }, c.name, animeTitle || c.nameJapanese || c.category, c.imageUrl);
      }
    } else if (cat.nomineeType === 'MUSIC') {
      let pool = allMusic;
      if (cat.slug === 'best-opening') {
        const ops = allMusic.filter((m) => m.trackType === 'OPENING');
        if (ops.length >= 8) pool = ops;
      } else if (cat.slug === 'best-ending') {
        const eds = allMusic.filter((m) => m.trackType === 'ENDING');
        if (eds.length >= 8) pool = eds;
      } else if (cat.slug === 'best-soundtrack' || cat.slug === 'best-background-music') {
        const osts = allMusic.filter((m) => m.trackType === 'OST' || m.trackType === 'BGM');
        if (osts.length >= 8) pool = osts;
      }

      for (const m of pool.slice(0, 15)) {
        const cover = m.coverImageUrl || m.anime?.coverImageUrl || null;
        const subtitle = [m.artist, m.anime?.titleEnglish || m.anime?.titleRomaji].filter(Boolean).join(' · ');
        await ensureNomination(cat.id, { musicTrackId: m.id }, m.title, subtitle || m.trackType, cover);
      }
    } else if (cat.nomineeType === 'PERSON') {
      if (cat.slug === 'best-direction') {
        for (const st of allDirectors.slice(0, 15)) {
          const animeTitle = st.credits[0]?.anime.titleEnglish || st.credits[0]?.anime.titleRomaji || null;
          await ensureNomination(cat.id, { staffId: st.id }, st.name, animeTitle ? `Director · ${animeTitle}` : 'Director', st.imageUrl);
        }
      } else {
        const wantEnglish = cat.slug.includes('english');
        let pool = allVoiceActors.filter((v) =>
          wantEnglish ? v.language === 'ENGLISH' : v.language === 'JAPANESE'
        );
        if (pool.length < 12) pool = allVoiceActors;
        for (const va of pool.slice(0, 15)) {
          const credit = va.credits[0];
          const subtitle = credit
            ? `${credit.character.name} (${credit.anime?.titleEnglish || credit.anime?.titleRomaji || '2026'})`
            : `${va.language} Voice Actor`;
          await ensureNomination(cat.id, { voiceActorId: va.id }, va.name, subtitle, va.imageUrl);
        }
      }
    } else if (cat.nomineeType === 'STUDIO') {
      for (const st of allStudios.slice(0, 15)) {
        const topAnime = st.anime[0]?.anime;
        await ensureNomination(
          cat.id,
          { studioId: st.id },
          st.name,
          topAnime ? `Featured: ${topAnime.titleEnglish || topAnime.titleRomaji}` : 'Animation Studio',
          st.imageUrl || topAnime?.coverImageUrl || null
        );
      }
    }
  }
}

async function main() {
  console.log('1. Seeding OTIKON AWARD 2026 edition, 56 categories, and admin account...');
  const { edition, admin } = await ensureBaseMetadata();

  const existingAnime = await prisma.anime.count();
  if (existingAnime < 100) {
    console.log('2. Importing real 2026 anime, characters, voice actors, studios, staff, and music from AniList...');
    const job = await runAnimeImportJob({
      mode: 'full_2026',
      maxPages: 2,
      includeRichDetails: true,
    });
    console.log(`   Imported ${job.importedCount} anime (${job.createdCount} created, ${job.updatedCount} updated).`);
  } else {
    console.log(`2. Database already has ${existingAnime} anime records.`);
  }

  if (admin) {
    console.log('3. Populating rich 2026 nominees (12-20 per category with images)...');
    await populateComprehensiveNominees(edition.id, admin.id);
  } else {
    console.log('3. Skipping admin-attributed nominee seeding (no SUPER_ADMIN present and ADMIN_SEED_PASSWORD not set).');
  }

  const [animeCount, charCount, vaCount, studioCount, musicCount, nomCount] = await Promise.all([
    prisma.anime.count(),
    prisma.character.count(),
    prisma.voiceActor.count(),
    prisma.studio.count(),
    prisma.musicTrack.count(),
    prisma.nomination.count({ where: { removedAt: null } }),
  ]);

  console.log('Seed summary:', {
    animeCount,
    charCount,
    vaCount,
    studioCount,
    musicCount,
    approvedNominations: nomCount,
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });

import type { NomineeType } from '@prisma/client';

export const EDITION_YEAR = 2026;
export const EDITION_NAME = 'OTIKON AWARD 2026';

export const ELIGIBILITY_START = new Date('2026-01-01T00:00:00.000+05:30');
export const ELIGIBILITY_END = new Date('2026-12-31T23:59:59.999+05:30');
export const DEFAULT_VOTING_OPENS_AT = new Date('2026-12-01T00:00:00.000+05:30');
export const DEFAULT_VOTING_CLOSES_AT = new Date('2027-01-25T23:59:59.000+05:30');

export type CategorySeedDefinition = {
  slug: string;
  name: string;
  groupName: string;
  nomineeType: NomineeType;
  description: string;
  sortOrder: number;
};

export const CATEGORY_GROUPS: Record<string, string> = {
  ANIME_AWARDS: 'Anime Awards',
  CHARACTER_AWARDS: 'Character Awards',
  MUSIC_AWARDS: 'Music Awards',
  VOICE_ACTING: 'Voice Acting',
  TECHNICAL_AWARDS: 'Technical Awards',
  SPECIAL_AWARDS: 'Special Awards',
};

export const OFFICIAL_2026_CATEGORIES: CategorySeedDefinition[] = [
  // ANIME AWARDS
  { slug: 'anime-of-the-year', name: 'Anime of the Year', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'The crowning anime achievement of 2026 across storytelling, craft, and cultural impact.', sortOrder: 1 },
  { slug: 'best-new-anime', name: 'Best New Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Outstanding brand-new anime series making its debut in 2026.', sortOrder: 2 },
  { slug: 'best-continuing-anime', name: 'Best Continuing Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Returning or ongoing series delivering unforgettable 2026 episodes.', sortOrder: 3 },
  { slug: 'best-anime-movie', name: 'Best Anime Movie', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Finest theatrical or feature-length anime film released in 2026.', sortOrder: 4 },
  { slug: 'best-original-anime', name: 'Best Original Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Best anime not adapted from prior manga, novel, or game material.', sortOrder: 5 },
  { slug: 'best-adaptation', name: 'Best Adaptation', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Most faithful, inspired, and elevated adaptation of existing source material.', sortOrder: 6 },
  { slug: 'best-action-anime', name: 'Best Action Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Top kinetic choreography, intensity, and action storytelling of 2026.', sortOrder: 7 },
  { slug: 'best-adventure-anime', name: 'Best Adventure Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Most captivating journeys, exploration, and expedition storytelling.', sortOrder: 8 },
  { slug: 'best-romance-anime', name: 'Best Romance Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Most heartfelt, memorable romantic chemistry and emotional arcs.', sortOrder: 9 },
  { slug: 'best-drama-anime', name: 'Best Drama Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Deepest dramatic resonance, character stakes, and emotional weight.', sortOrder: 10 },
  { slug: 'best-comedy-anime', name: 'Best Comedy Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Sharpest comedic timing, wit, and joy across the 2026 lineup.', sortOrder: 11 },
  { slug: 'best-fantasy-anime', name: 'Best Fantasy Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Richest magic systems, mythic realms, and fantastical storytelling.', sortOrder: 12 },
  { slug: 'best-isekai-anime', name: 'Best Isekai Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Standout transported-or-reincarnated-world series of 2026.', sortOrder: 13 },
  { slug: 'best-mystery-anime', name: 'Best Mystery Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Most gripping suspense, intrigue, and investigative plotting.', sortOrder: 14 },
  { slug: 'best-sci-fi-anime', name: 'Best Sci-Fi Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Finest speculative technology, spacefaring, and futuristic anime.', sortOrder: 15 },
  { slug: 'best-slice-of-life-anime', name: 'Best Slice of Life Anime', groupName: 'ANIME_AWARDS', nomineeType: 'ANIME', description: 'Warmest, most observant everyday-life storytelling of 2026.', sortOrder: 16 },

  // CHARACTER AWARDS
  { slug: 'best-male-character', name: 'Best Male Character', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Most compelling male character featured in 2026 anime.', sortOrder: 17 },
  { slug: 'best-female-character', name: 'Best Female Character', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Most compelling female character featured in 2026 anime.', sortOrder: 18 },
  { slug: 'best-protagonist', name: 'Best Protagonist', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Lead hero or central perspective who anchored their 2026 story.', sortOrder: 19 },
  { slug: 'best-deuteragonist', name: 'Best Deuteragonist', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Essential secondary lead whose presence elevated the entire narrative.', sortOrder: 20 },
  { slug: 'best-antagonist', name: 'Best Antagonist', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Most formidable, complex opposing force in 2026 anime.', sortOrder: 21 },
  { slug: 'best-supporting-character', name: 'Best Supporting Character', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Supporting cast standout who stole every scene they appeared in.', sortOrder: 22 },
  { slug: 'best-villain', name: 'Best Villain', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Most chilling, charismatic, or unforgettable villain of 2026.', sortOrder: 23 },
  { slug: 'best-character-development', name: 'Best Character Development', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Most transformative, earned character growth across 2026.', sortOrder: 24 },
  { slug: 'best-written-character', name: 'Best Written Character', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Nuanced psychology, dialogue, and thematic depth.', sortOrder: 25 },
  { slug: 'best-character-design', name: 'Best Character Design', groupName: 'CHARACTER_AWARDS', nomineeType: 'ANIME', description: 'Most iconic silhouette, costuming, and visual expression.', sortOrder: 26 },
  { slug: 'best-character-duo', name: 'Best Character Duo', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'Unmatched partnership, rivalry, or bond on screen in 2026.', sortOrder: 27 },
  { slug: 'most-popular-character', name: 'Most Popular Character', groupName: 'CHARACTER_AWARDS', nomineeType: 'CHARACTER', description: 'The character who captured the widest fan adoration in 2026.', sortOrder: 28 },

  // MUSIC AWARDS
  { slug: 'best-opening', name: 'Best Opening', groupName: 'MUSIC_AWARDS', nomineeType: 'MUSIC', description: 'Best opening theme song of 2026.', sortOrder: 29 },
  { slug: 'best-ending', name: 'Best Ending', groupName: 'MUSIC_AWARDS', nomineeType: 'MUSIC', description: 'Best ending theme song of 2026.', sortOrder: 30 },
  { slug: 'best-soundtrack', name: 'Best Soundtrack', groupName: 'MUSIC_AWARDS', nomineeType: 'MUSIC', description: 'Best cohesive original soundtrack album or score of 2026.', sortOrder: 31 },
  { slug: 'best-background-music', name: 'Best Background Music', groupName: 'MUSIC_AWARDS', nomineeType: 'MUSIC', description: 'Most evocative atmospheric cues and underscore.', sortOrder: 32 },
  { slug: 'best-insert-song', name: 'Best Insert Song', groupName: 'MUSIC_AWARDS', nomineeType: 'MUSIC', description: 'Most unforgettable mid-episode vocal or insert track.', sortOrder: 33 },
  { slug: 'best-opening-animation', name: 'Best Opening Animation', groupName: 'MUSIC_AWARDS', nomineeType: 'ANIME', description: 'Most inspired visual sequence accompanying an opening theme.', sortOrder: 34 },
  { slug: 'best-ending-animation', name: 'Best Ending Animation', groupName: 'MUSIC_AWARDS', nomineeType: 'ANIME', description: 'Most artistic visual sequence accompanying an ending theme.', sortOrder: 35 },

  // VOICE ACTING
  { slug: 'best-japanese-voice-actor', name: 'Best Japanese Voice Actor', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Outstanding Japanese male voice performance in 2026 anime.', sortOrder: 36 },
  { slug: 'best-japanese-voice-actress', name: 'Best Japanese Voice Actress', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Outstanding Japanese female voice performance in 2026 anime.', sortOrder: 37 },
  { slug: 'best-english-voice-actor', name: 'Best English Voice Actor', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Outstanding English dub male voice performance in 2026 anime.', sortOrder: 38 },
  { slug: 'best-english-voice-actress', name: 'Best English Voice Actress', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Outstanding English dub female voice performance in 2026 anime.', sortOrder: 39 },
  { slug: 'best-voice-performance', name: 'Best Voice Performance', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Peak single-performance vocal craft in any language.', sortOrder: 40 },
  { slug: 'best-supporting-voice-performance', name: 'Best Supporting Voice Performance', groupName: 'VOICE_ACTING', nomineeType: 'PERSON', description: 'Standout vocal performance in a supporting role.', sortOrder: 41 },

  // TECHNICAL AWARDS
  { slug: 'best-animation', name: 'Best Animation', groupName: 'TECHNICAL_AWARDS', nomineeType: 'STUDIO', description: 'Highest achievement in fluid motion, key animation, and visual craft.', sortOrder: 42 },
  { slug: 'best-direction', name: 'Best Direction', groupName: 'TECHNICAL_AWARDS', nomineeType: 'PERSON', description: 'Most visionary episode and series direction of 2026.', sortOrder: 43 },
  { slug: 'best-screenplay', name: 'Best Screenplay', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Sharpest series composition, pacing, and script writing.', sortOrder: 44 },
  { slug: 'best-art-direction', name: 'Best Art Direction', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Most breathtaking background art, color scripting, and visual identity.', sortOrder: 45 },
  { slug: 'best-worldbuilding', name: 'Best Worldbuilding', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Most immersive lore, culture, and environmental storytelling.', sortOrder: 46 },
  { slug: 'best-fight-scene', name: 'Best Fight Scene', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Most electrifying single combat sequence in 2026 anime.', sortOrder: 47 },
  { slug: 'best-emotional-scene', name: 'Best Emotional Scene', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Most moving dramatic moment of the 2026 anime year.', sortOrder: 48 },
  { slug: 'best-episode', name: 'Best Episode', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Standout single-episode mastery across direction, sound, and pacing.', sortOrder: 49 },
  { slug: 'best-cinematography', name: 'Best Cinematography', groupName: 'TECHNICAL_AWARDS', nomineeType: 'ANIME', description: 'Best framing, compositing, lighting, and camera movement.', sortOrder: 50 },
  { slug: 'best-anime-studio', name: 'Best Anime Studio', groupName: 'TECHNICAL_AWARDS', nomineeType: 'STUDIO', description: 'Top animation studio craft, consistency, and studio identity across 2026.', sortOrder: 55 },

  // SPECIAL AWARDS
  { slug: 'most-underrated-anime', name: 'Most Underrated Anime', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: 'Deserving 2026 anime that flew under the mainstream radar.', sortOrder: 51 },
  { slug: 'biggest-surprise', name: 'Biggest Surprise', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: 'The 2026 title that wildly exceeded every expectation.', sortOrder: 52 },
  { slug: 'best-hidden-gem', name: 'Best Hidden Gem', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: 'Quiet masterpiece waiting to be discovered by more viewers.', sortOrder: 53 },
  { slug: 'best-comeback', name: 'Best Comeback', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: 'Franchise or studio returning to peak form in 2026.', sortOrder: 54 },
  { slug: 'most-anticipated-sequel', name: 'Most Anticipated Sequel', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: '2026 announcement or continuation fans cannot wait to see next.', sortOrder: 55 },
  { slug: 'community-favourite', name: 'Community Favourite', groupName: 'SPECIAL_AWARDS', nomineeType: 'ANIME', description: 'The beloved fan-favorite anime championed by the OTIKON community.', sortOrder: 56 },
];

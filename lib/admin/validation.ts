import { z } from 'zod';

export const VALID_FORMATS = ['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC'] as const;
export const VALID_SEASONS = ['WINTER', 'SPRING', 'SUMMER', 'FALL'] as const;

export const adminLoginSchema = z.object({
  identifier: z.string().trim().min(2).max(160),
  password: z.string().min(1).max(200),
});

export const createAdminUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may contain letters, numbers, underscores, hyphens, and dots.'),
  email: z.string().trim().email().max(160),
  password: z
    .string()
    .min(12, 'Password must be at least 12 characters.')
    .max(200)
    .regex(/[A-Z]/, 'Password must include an uppercase letter.')
    .regex(/[a-z]/, 'Password must include a lowercase letter.')
    .regex(/[0-9]/, 'Password must include a number.'),
  role: z.enum(['ADMIN', 'SUPER_ADMIN']).default('ADMIN'),
  displayName: z.string().trim().max(80).optional(),
});

export const optionalUrlSchema = z
  .union([
    z.string().trim().url().max(1000),
    z.string().trim().regex(/^\/uploads\/[a-zA-Z0-9._/-]+$/),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === '' ? null : val));

export const animePayloadSchema = z.object({
  aniListId: z.number().int().positive().nullable().optional(),
  malId: z.number().int().positive().nullable().optional(),
  titleEnglish: z.string().trim().max(300).nullable().optional(),
  titleRomaji: z.string().trim().min(1, 'Romaji title is required.').max(300),
  titleJapanese: z.string().trim().max(300).nullable().optional(),
  synopsis: z.string().trim().max(15000).nullable().optional(),
  format: z.string().trim().max(40).nullable().optional(),
  status: z.string().trim().max(40).nullable().optional(),
  releaseYear: z.number().int().min(1917).max(2035).nullable().optional(),
  releaseSeason: z.string().trim().max(20).nullable().optional(),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  announcedEpisodes: z.number().int().min(0).max(5000).nullable().optional(),
  confirmedEpisodes: z.number().int().min(0).max(5000).nullable().optional(),
  duration: z.number().int().min(1).max(1000).nullable().optional(),
  demographics: z.string().trim().max(120).nullable().optional(),
  ageClassification: z.string().trim().max(120).nullable().optional(),
  sourceMaterial: z.string().trim().max(120).nullable().optional(),
  originalCreator: z.string().trim().max(200).nullable().optional(),
  officialWebsite: optionalUrlSchema,
  trailerUrl: optionalUrlSchema,
  coverImageUrl: optionalUrlSchema,
  bannerImageUrl: optionalUrlSchema,
  averageScore: z.number().int().min(0).max(100).nullable().optional(),
  popularity: z.number().int().min(0).nullable().optional(),
  isRecap: z.boolean().optional(),
  verificationStatus: z.enum(['UNVERIFIED', 'VERIFIED', 'NEEDS_CORRECTION']).optional(),
  genres: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  allowDuplicateTitle: z.boolean().optional(),
});

export const eligibilityReviewSchema = z.object({
  animeIds: z.array(z.string().uuid()).min(1).max(250),
  status: z.enum([
    'NEEDS_REVIEW',
    'APPROVED',
    'REJECTED',
    'ELIGIBLE',
    'INELIGIBLE',
    'PROVISIONAL',
    'DELAYED',
  ]),
  reason: z.string().trim().max(2000).nullable().optional(),
  has2026Premiere: z.boolean().optional(),
  has2026Episodes: z.boolean().optional(),
  isRecap: z.boolean().optional(),
});

export const editionSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  name: z.string().trim().min(2).max(120),
  eligibilityStart: z.string().min(4),
  eligibilityEnd: z.string().min(4),
  votingOpensAt: z.string().nullable().optional(),
  votingClosesAt: z.string().min(4),
  votingManuallyClosed: z.boolean().optional(),
});

export const categorySchema = z.object({
  editionId: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  name: z.string().trim().min(2).max(120),
  groupName: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1500).nullable().optional(),
  eligibilityRequirements: z.string().trim().max(3000).nullable().optional(),
  nomineeType: z.enum(['ANIME', 'CHARACTER', 'PERSON', 'MUSIC', 'STUDIO']),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  active: z.boolean().default(true),
});

export const nominationCreateSchema = z.object({
  categoryId: z.string().uuid(),
  animeId: z.string().uuid().nullable().optional(),
  characterId: z.string().uuid().nullable().optional(),
  voiceActorId: z.string().uuid().nullable().optional(),
  musicTrackId: z.string().uuid().nullable().optional(),
  studioId: z.string().uuid().nullable().optional(),
  staffId: z.string().uuid().nullable().optional(),
  episodeId: z.string().uuid().nullable().optional(),
  nomineeLabel: z.string().trim().min(1).max(300),
  nomineeSubtitle: z.string().trim().max(300).nullable().optional(),
  imageUrl: optionalUrlSchema,
  description: z.string().trim().max(2000).nullable().optional(),
  reason: z.string().trim().max(2000).nullable().optional(),
  sourceName: z.string().trim().max(200).nullable().optional(),
  sourceUrl: optionalUrlSchema,
  verificationStatus: z.enum(['VERIFIED', 'UNVERIFIED', 'NEEDS_CORRECTION']).optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
  sourceSuggestionId: z.string().uuid().nullable().optional(),
});

export const bulkNominateEligibleSchema = z.object({
  categoryId: z.string().uuid(),
  animeIds: z.array(z.string().uuid()).max(500).optional(),
  nominateAllEligible: z.boolean().optional(),
  formatFilter: z.string().trim().optional(),
});

export const suggestionReviewSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'PENDING']),
  reviewNote: z.string().trim().max(1500).nullable().optional(),
  createNominationOnApprove: z.boolean().optional(),
  imageUrl: optionalUrlSchema,
});

export const votingConfigSchema = z.object({
  editionId: z.string().uuid(),
  votingOpensAt: z.string().nullable().optional(),
  votingClosesAt: z.string().optional(),
  votingManuallyClosed: z.boolean().optional(),
  action: z.enum(['UPDATE_SCHEDULE', 'OPEN_VOTING', 'CLOSE_VOTING', 'PUBLISH_RESULTS', 'UNPUBLISH_RESULTS']).optional(),
  confirmationText: z.string().optional(),
});

export const backupScheduleSchema = z.object({
  enabled: z.boolean(),
  intervalHours: z.number().int().min(1).max(720),
  retentionCount: z.number().int().min(1).max(100),
  includePgDump: z.boolean().default(true),
});

export const backupRestoreSchema = z.object({
  backupId: z.string().uuid(),
  confirmationText: z.string().trim().min(1),
  password: z.string().min(1),
});

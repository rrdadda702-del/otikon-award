/*
  Warnings:

  - You are about to drop the `AdminAuditLog` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Anime` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AnimeCharacter` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AnimeEligibility` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AnimeStudio` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AwardCategory` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `AwardEdition` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Character` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `CharacterVoiceActor` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ImportJob` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MusicTrack` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Nomination` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `NominationSuggestion` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `SourceRecord` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Studio` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `UserProfile` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VoiceActor` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Vote` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VoteAuditLog` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "TokenPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "TrackType" AS ENUM ('OPENING', 'ENDING', 'INSERT', 'BGM', 'OST', 'CHARACTER_SONG');

-- CreateEnum
CREATE TYPE "DeviceCategory" AS ENUM ('DESKTOP', 'MOBILE', 'TABLET', 'BOT', 'UNKNOWN');

-- AlterEnum
ALTER TYPE "NomineeType" ADD VALUE 'STUDIO';

-- DropForeignKey
ALTER TABLE "AnimeCharacter" DROP CONSTRAINT "AnimeCharacter_animeId_fkey";

-- DropForeignKey
ALTER TABLE "AnimeCharacter" DROP CONSTRAINT "AnimeCharacter_characterId_fkey";

-- DropForeignKey
ALTER TABLE "AnimeEligibility" DROP CONSTRAINT "AnimeEligibility_animeId_fkey";

-- DropForeignKey
ALTER TABLE "AnimeStudio" DROP CONSTRAINT "AnimeStudio_animeId_fkey";

-- DropForeignKey
ALTER TABLE "AnimeStudio" DROP CONSTRAINT "AnimeStudio_studioId_fkey";

-- DropForeignKey
ALTER TABLE "AwardCategory" DROP CONSTRAINT "AwardCategory_editionId_fkey";

-- DropForeignKey
ALTER TABLE "CharacterVoiceActor" DROP CONSTRAINT "CharacterVoiceActor_characterId_fkey";

-- DropForeignKey
ALTER TABLE "CharacterVoiceActor" DROP CONSTRAINT "CharacterVoiceActor_voiceActorId_fkey";

-- DropForeignKey
ALTER TABLE "MusicTrack" DROP CONSTRAINT "MusicTrack_animeId_fkey";

-- DropForeignKey
ALTER TABLE "Nomination" DROP CONSTRAINT "Nomination_animeId_fkey";

-- DropForeignKey
ALTER TABLE "Nomination" DROP CONSTRAINT "Nomination_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "Nomination" DROP CONSTRAINT "Nomination_characterId_fkey";

-- DropForeignKey
ALTER TABLE "NominationSuggestion" DROP CONSTRAINT "NominationSuggestion_userId_fkey";

-- DropForeignKey
ALTER TABLE "SourceRecord" DROP CONSTRAINT "SourceRecord_animeId_fkey";

-- DropForeignKey
ALTER TABLE "SourceRecord" DROP CONSTRAINT "SourceRecord_importJobId_fkey";

-- DropForeignKey
ALTER TABLE "UserProfile" DROP CONSTRAINT "UserProfile_userId_fkey";

-- DropForeignKey
ALTER TABLE "Vote" DROP CONSTRAINT "Vote_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "Vote" DROP CONSTRAINT "Vote_nominationId_fkey";

-- DropForeignKey
ALTER TABLE "Vote" DROP CONSTRAINT "Vote_userId_fkey";

-- DropTable
DROP TABLE "AdminAuditLog";

-- DropTable
DROP TABLE "Anime";

-- DropTable
DROP TABLE "AnimeCharacter";

-- DropTable
DROP TABLE "AnimeEligibility";

-- DropTable
DROP TABLE "AnimeStudio";

-- DropTable
DROP TABLE "AwardCategory";

-- DropTable
DROP TABLE "AwardEdition";

-- DropTable
DROP TABLE "Character";

-- DropTable
DROP TABLE "CharacterVoiceActor";

-- DropTable
DROP TABLE "ImportJob";

-- DropTable
DROP TABLE "MusicTrack";

-- DropTable
DROP TABLE "Nomination";

-- DropTable
DROP TABLE "NominationSuggestion";

-- DropTable
DROP TABLE "SourceRecord";

-- DropTable
DROP TABLE "Studio";

-- DropTable
DROP TABLE "User";

-- DropTable
DROP TABLE "UserProfile";

-- DropTable
DROP TABLE "VoiceActor";

-- DropTable
DROP TABLE "Vote";

-- DropTable
DROP TABLE "VoteAuditLog";

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "suspendedAt" TIMESTAMP(3),
    "suspensionReason" TEXT,
    "deletedAt" TIMESTAMP(3),
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "termsAcceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" TEXT,
    "avatarUrl" TEXT,
    "bio" TEXT,
    "showVotingHistory" BOOLEAN NOT NULL DEFAULT false,
    "showSuggestions" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "purpose" "TokenPurpose" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime" (
    "id" UUID NOT NULL,
    "aniListId" INTEGER,
    "malId" INTEGER,
    "titleEnglish" TEXT,
    "titleRomaji" TEXT NOT NULL,
    "titleJapanese" TEXT,
    "synopsis" TEXT,
    "format" TEXT,
    "status" TEXT,
    "releaseYear" INTEGER,
    "releaseSeason" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "announcedEpisodes" INTEGER,
    "confirmedEpisodes" INTEGER,
    "duration" INTEGER,
    "demographics" TEXT,
    "ageClassification" TEXT,
    "sourceMaterial" TEXT,
    "originalCreator" TEXT,
    "officialWebsite" TEXT,
    "trailerUrl" TEXT,
    "coverImageUrl" TEXT,
    "bannerImageUrl" TEXT,
    "averageScore" INTEGER,
    "popularity" INTEGER,
    "isRecap" BOOLEAN NOT NULL DEFAULT false,
    "dataSource" TEXT NOT NULL DEFAULT 'AniList',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "sourceData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_alternative_titles" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "language" TEXT,

    CONSTRAINT "anime_alternative_titles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_genres" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'GENRE',

    CONSTRAINT "anime_genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_seasons" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "season" TEXT NOT NULL,
    "courNumber" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,

    CONSTRAINT "anime_seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_relations" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "relatedAnimeId" UUID,
    "relatedAniListId" INTEGER,
    "relationType" TEXT NOT NULL,
    "relatedTitle" TEXT,
    "relatedFormat" TEXT,
    "relatedCoverUrl" TEXT,

    CONSTRAINT "anime_relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_eligibility" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "status" "EligibilityStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "reason" TEXT,
    "has2026Premiere" BOOLEAN NOT NULL DEFAULT false,
    "has2026Episodes" BOOLEAN NOT NULL DEFAULT false,
    "isRecap" BOOLEAN NOT NULL DEFAULT false,
    "reviewedBy" UUID,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "anime_eligibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "characters" (
    "id" UUID NOT NULL,
    "aniListId" INTEGER,
    "malId" INTEGER,
    "name" TEXT NOT NULL,
    "nameJapanese" TEXT,
    "alternativeNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "imageUrl" TEXT,
    "personality" TEXT,
    "background" TEXT,
    "storyImportance" TEXT,
    "characterDevelopment" TEXT,
    "abilities" TEXT,
    "affiliations" TEXT,
    "relationships" TEXT,
    "firstAppearance" TEXT,
    "spoilerNotes" TEXT,
    "category" TEXT NOT NULL DEFAULT 'MAJOR_SUPPORTING',
    "awardEligibility" BOOLEAN NOT NULL DEFAULT true,
    "popularity" INTEGER,
    "dataSource" TEXT NOT NULL DEFAULT 'AniList',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_characters" (
    "animeId" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "role" TEXT,
    "characterCategory" TEXT,
    "protagonistRole" TEXT,
    "isSpoiler" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "anime_characters_pkey" PRIMARY KEY ("animeId","characterId")
);

-- CreateTable
CREATE TABLE "voice_actors" (
    "id" UUID NOT NULL,
    "aniListId" INTEGER,
    "malId" INTEGER,
    "name" TEXT NOT NULL,
    "nameJapanese" TEXT,
    "language" TEXT NOT NULL DEFAULT 'JAPANESE',
    "imageUrl" TEXT,
    "biography" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'AniList',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voice_actors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "character_voice_actors" (
    "id" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "voiceActorId" UUID NOT NULL,
    "animeId" UUID,
    "language" TEXT NOT NULL DEFAULT 'JAPANESE',

    CONSTRAINT "character_voice_actors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "studios" (
    "id" UUID NOT NULL,
    "aniListId" INTEGER,
    "name" TEXT NOT NULL,
    "nameJapanese" TEXT,
    "isAnimationStudio" BOOLEAN NOT NULL DEFAULT true,
    "website" TEXT,
    "imageUrl" TEXT,
    "description" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "studios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_studios" (
    "animeId" UUID NOT NULL,
    "studioId" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ANIMATION_STUDIO',

    CONSTRAINT "anime_studios_pkey" PRIMARY KEY ("animeId","studioId")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" UUID NOT NULL,
    "aniListId" INTEGER,
    "malId" INTEGER,
    "name" TEXT NOT NULL,
    "nameJapanese" TEXT,
    "imageUrl" TEXT,
    "biography" TEXT,
    "primaryRole" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anime_staff" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "roleDetail" TEXT,
    "episodeRange" TEXT,

    CONSTRAINT "anime_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "episodes" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "episodeNumber" INTEGER NOT NULL,
    "title" TEXT,
    "airDate" TIMESTAMP(3),
    "duration" INTEGER,
    "synopsis" TEXT,
    "is2026Eligible" BOOLEAN NOT NULL DEFAULT false,
    "thumbnailUrl" TEXT,

    CONSTRAINT "episodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music_tracks" (
    "id" UUID NOT NULL,
    "animeId" UUID,
    "title" TEXT NOT NULL,
    "titleJapanese" TEXT,
    "artist" TEXT,
    "vocalist" TEXT,
    "composer" TEXT,
    "lyricist" TEXT,
    "arranger" TEXT,
    "musicLabel" TEXT,
    "releaseDate" TIMESTAMP(3),
    "trackType" "TrackType" NOT NULL,
    "trackNumber" INTEGER,
    "sequenceNumber" INTEGER,
    "coverImageUrl" TEXT,
    "officialVideoUrl" TEXT,
    "officialStreamUrl" TEXT,
    "copyrightOwner" TEXT,
    "sourceUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "music_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music_episode_ranges" (
    "id" UUID NOT NULL,
    "musicTrackId" UUID NOT NULL,
    "episodeStart" INTEGER NOT NULL,
    "episodeEnd" INTEGER,
    "note" TEXT,

    CONSTRAINT "music_episode_ranges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "award_editions" (
    "id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'OTIKON AWARD 2026',
    "eligibilityStart" TIMESTAMP(3) NOT NULL,
    "eligibilityEnd" TIMESTAMP(3) NOT NULL,
    "votingOpensAt" TIMESTAMP(3),
    "votingClosesAt" TIMESTAMP(3) NOT NULL,
    "votingManuallyClosed" BOOLEAN NOT NULL DEFAULT false,
    "resultsPublishedAt" TIMESTAMP(3),
    "resultsPublishedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "award_editions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "award_categories" (
    "id" UUID NOT NULL,
    "editionId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "description" TEXT,
    "nomineeType" "NomineeType" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "award_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nominations" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "animeId" UUID,
    "characterId" UUID,
    "voiceActorId" UUID,
    "musicTrackId" UUID,
    "studioId" UUID,
    "staffId" UUID,
    "nomineeLabel" TEXT NOT NULL,
    "nomineeSubtitle" TEXT,
    "imageUrl" TEXT,
    "sourceSuggestionId" UUID,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),
    "removedReason" TEXT,

    CONSTRAINT "nominations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nomination_suggestions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "nomineeType" "NomineeType" NOT NULL,
    "nomineeId" TEXT NOT NULL,
    "animeId" UUID,
    "characterId" UUID,
    "voiceActorId" UUID,
    "musicTrackId" UUID,
    "studioId" UUID,
    "staffId" UUID,
    "nomineeLabel" TEXT NOT NULL,
    "explanation" TEXT,
    "status" "SuggestionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "nomination_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "votes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "nominationId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vote_audit_logs" (
    "id" UUID NOT NULL,
    "voteId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "oldNominationId" UUID,
    "newNominationId" UUID,
    "action" TEXT NOT NULL DEFAULT 'CAST',
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" UUID NOT NULL,

    CONSTRAINT "vote_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "results_snapshots" (
    "id" UUID NOT NULL,
    "editionId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "nominationId" UUID NOT NULL,
    "nomineeLabel" TEXT NOT NULL,
    "nomineeSubtitle" TEXT,
    "imageUrl" TEXT,
    "voteCount" INTEGER NOT NULL,
    "totalCategoryVotes" INTEGER NOT NULL,
    "percentage" DOUBLE PRECISION NOT NULL,
    "rank" INTEGER NOT NULL,
    "isWinner" BOOLEAN NOT NULL DEFAULT false,
    "isTie" BOOLEAN NOT NULL DEFAULT false,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "results_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "rateLimitPerMin" INTEGER NOT NULL DEFAULT 60,
    "lastSyncedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_jobs" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "season" TEXT,
    "format" TEXT,
    "requestedPages" INTEGER NOT NULL,
    "pagesScanned" INTEGER NOT NULL,
    "sourceTotal" INTEGER NOT NULL,
    "importedCount" INTEGER NOT NULL,
    "createdCount" INTEGER NOT NULL,
    "updatedCount" INTEGER NOT NULL,
    "conflictCount" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "errorLog" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_records" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL DEFAULT 'ANIME',
    "animeId" UUID,
    "importJobId" UUID NOT NULL,
    "rawData" JSONB NOT NULL,
    "conflictFlag" BOOLEAN NOT NULL DEFAULT false,
    "conflictReason" TEXT,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "source_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_events" (
    "id" UUID NOT NULL,
    "sessionKeyHash" TEXT NOT NULL,
    "visitorKeyHash" TEXT NOT NULL,
    "userId" UUID,
    "path" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "referrer" TEXT,
    "deviceCategory" "DeviceCategory" NOT NULL DEFAULT 'UNKNOWN',
    "browserCategory" TEXT,
    "region" TEXT,
    "isTestData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_daily" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "pageViews" INTEGER NOT NULL DEFAULT 0,
    "uniqueVisitors" INTEGER NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "registrations" INTEGER NOT NULL DEFAULT 0,
    "votesCast" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "analytics_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "adminId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "linkUrl" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedBy" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_outbox" (
    "id" UUID NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyText" TEXT NOT NULL,
    "tokenPurpose" TEXT,
    "deliveryMode" TEXT NOT NULL DEFAULT 'DEV_LOG',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_createdAt_idx" ON "users"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_userId_key" ON "user_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_tokenHash_key" ON "user_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "user_sessions_userId_revokedAt_idx" ON "user_sessions"("userId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_tokenHash_key" ON "verification_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "verification_tokens_userId_purpose_idx" ON "verification_tokens"("userId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "anime_aniListId_key" ON "anime"("aniListId");

-- CreateIndex
CREATE UNIQUE INDEX "anime_malId_key" ON "anime"("malId");

-- CreateIndex
CREATE INDEX "anime_releaseYear_releaseSeason_idx" ON "anime"("releaseYear", "releaseSeason");

-- CreateIndex
CREATE INDEX "anime_format_idx" ON "anime"("format");

-- CreateIndex
CREATE INDEX "anime_popularity_idx" ON "anime"("popularity");

-- CreateIndex
CREATE INDEX "anime_titleRomaji_idx" ON "anime"("titleRomaji");

-- CreateIndex
CREATE INDEX "anime_alternative_titles_title_idx" ON "anime_alternative_titles"("title");

-- CreateIndex
CREATE UNIQUE INDEX "anime_alternative_titles_animeId_title_key" ON "anime_alternative_titles"("animeId", "title");

-- CreateIndex
CREATE INDEX "anime_genres_name_idx" ON "anime_genres"("name");

-- CreateIndex
CREATE UNIQUE INDEX "anime_genres_animeId_name_kind_key" ON "anime_genres"("animeId", "name", "kind");

-- CreateIndex
CREATE INDEX "anime_seasons_year_season_idx" ON "anime_seasons"("year", "season");

-- CreateIndex
CREATE UNIQUE INDEX "anime_seasons_animeId_year_season_courNumber_key" ON "anime_seasons"("animeId", "year", "season", "courNumber");

-- CreateIndex
CREATE INDEX "anime_relations_animeId_idx" ON "anime_relations"("animeId");

-- CreateIndex
CREATE UNIQUE INDEX "anime_relations_animeId_relationType_relatedAniListId_key" ON "anime_relations"("animeId", "relationType", "relatedAniListId");

-- CreateIndex
CREATE UNIQUE INDEX "anime_eligibility_animeId_key" ON "anime_eligibility"("animeId");

-- CreateIndex
CREATE INDEX "anime_eligibility_status_idx" ON "anime_eligibility"("status");

-- CreateIndex
CREATE UNIQUE INDEX "characters_aniListId_key" ON "characters"("aniListId");

-- CreateIndex
CREATE UNIQUE INDEX "characters_malId_key" ON "characters"("malId");

-- CreateIndex
CREATE INDEX "characters_name_idx" ON "characters"("name");

-- CreateIndex
CREATE INDEX "characters_popularity_idx" ON "characters"("popularity");

-- CreateIndex
CREATE UNIQUE INDEX "voice_actors_aniListId_key" ON "voice_actors"("aniListId");

-- CreateIndex
CREATE UNIQUE INDEX "voice_actors_malId_key" ON "voice_actors"("malId");

-- CreateIndex
CREATE INDEX "voice_actors_name_idx" ON "voice_actors"("name");

-- CreateIndex
CREATE INDEX "voice_actors_language_idx" ON "voice_actors"("language");

-- CreateIndex
CREATE INDEX "character_voice_actors_voiceActorId_idx" ON "character_voice_actors"("voiceActorId");

-- CreateIndex
CREATE INDEX "character_voice_actors_animeId_idx" ON "character_voice_actors"("animeId");

-- CreateIndex
CREATE UNIQUE INDEX "character_voice_actors_characterId_voiceActorId_animeId_lan_key" ON "character_voice_actors"("characterId", "voiceActorId", "animeId", "language");

-- CreateIndex
CREATE UNIQUE INDEX "studios_aniListId_key" ON "studios"("aniListId");

-- CreateIndex
CREATE UNIQUE INDEX "studios_name_key" ON "studios"("name");

-- CreateIndex
CREATE INDEX "studios_name_idx" ON "studios"("name");

-- CreateIndex
CREATE UNIQUE INDEX "staff_aniListId_key" ON "staff"("aniListId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_malId_key" ON "staff"("malId");

-- CreateIndex
CREATE INDEX "staff_name_idx" ON "staff"("name");

-- CreateIndex
CREATE INDEX "anime_staff_staffId_idx" ON "anime_staff"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "anime_staff_animeId_staffId_role_key" ON "anime_staff"("animeId", "staffId", "role");

-- CreateIndex
CREATE INDEX "episodes_airDate_idx" ON "episodes"("airDate");

-- CreateIndex
CREATE UNIQUE INDEX "episodes_animeId_episodeNumber_key" ON "episodes"("animeId", "episodeNumber");

-- CreateIndex
CREATE INDEX "music_tracks_animeId_trackType_idx" ON "music_tracks"("animeId", "trackType");

-- CreateIndex
CREATE INDEX "music_tracks_title_idx" ON "music_tracks"("title");

-- CreateIndex
CREATE UNIQUE INDEX "award_editions_year_key" ON "award_editions"("year");

-- CreateIndex
CREATE INDEX "award_categories_groupName_sortOrder_idx" ON "award_categories"("groupName", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "award_categories_editionId_slug_key" ON "award_categories"("editionId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "award_categories_editionId_name_key" ON "award_categories"("editionId", "name");

-- CreateIndex
CREATE INDEX "nominations_categoryId_removedAt_idx" ON "nominations"("categoryId", "removedAt");

-- CreateIndex
CREATE INDEX "nomination_suggestions_status_createdAt_idx" ON "nomination_suggestions"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "nomination_suggestions_userId_categoryId_nomineeId_key" ON "nomination_suggestions"("userId", "categoryId", "nomineeId");

-- CreateIndex
CREATE INDEX "votes_categoryId_nominationId_idx" ON "votes"("categoryId", "nominationId");

-- CreateIndex
CREATE INDEX "votes_createdAt_idx" ON "votes"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "votes_userId_categoryId_key" ON "votes"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "vote_audit_logs_actorUserId_changedAt_idx" ON "vote_audit_logs"("actorUserId", "changedAt");

-- CreateIndex
CREATE INDEX "results_snapshots_editionId_categoryId_rank_idx" ON "results_snapshots"("editionId", "categoryId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "results_snapshots_editionId_categoryId_nominationId_key" ON "results_snapshots"("editionId", "categoryId", "nominationId");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_name_key" ON "data_sources"("name");

-- CreateIndex
CREATE INDEX "import_jobs_createdAt_idx" ON "import_jobs"("createdAt");

-- CreateIndex
CREATE INDEX "source_records_source_externalId_idx" ON "source_records"("source", "externalId");

-- CreateIndex
CREATE INDEX "source_records_conflictFlag_idx" ON "source_records"("conflictFlag");

-- CreateIndex
CREATE UNIQUE INDEX "source_records_source_externalId_importJobId_key" ON "source_records"("source", "externalId", "importJobId");

-- CreateIndex
CREATE INDEX "visitor_events_createdAt_idx" ON "visitor_events"("createdAt");

-- CreateIndex
CREATE INDEX "visitor_events_path_idx" ON "visitor_events"("path");

-- CreateIndex
CREATE INDEX "visitor_events_sessionKeyHash_createdAt_idx" ON "visitor_events"("sessionKeyHash", "createdAt");

-- CreateIndex
CREATE INDEX "visitor_events_visitorKeyHash_createdAt_idx" ON "visitor_events"("visitorKeyHash", "createdAt");

-- CreateIndex
CREATE INDEX "visitor_events_entityType_entityId_idx" ON "visitor_events"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_daily_date_key" ON "analytics_daily"("date");

-- CreateIndex
CREATE INDEX "admin_audit_logs_createdAt_idx" ON "admin_audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "admin_audit_logs_adminId_idx" ON "admin_audit_logs"("adminId");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "site_settings_key_key" ON "site_settings"("key");

-- CreateIndex
CREATE INDEX "email_outbox_toEmail_createdAt_idx" ON "email_outbox"("toEmail", "createdAt");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_alternative_titles" ADD CONSTRAINT "anime_alternative_titles_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_genres" ADD CONSTRAINT "anime_genres_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_seasons" ADD CONSTRAINT "anime_seasons_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_relations" ADD CONSTRAINT "anime_relations_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_relations" ADD CONSTRAINT "anime_relations_relatedAnimeId_fkey" FOREIGN KEY ("relatedAnimeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_eligibility" ADD CONSTRAINT "anime_eligibility_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_characters" ADD CONSTRAINT "anime_characters_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_characters" ADD CONSTRAINT "anime_characters_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_voice_actors" ADD CONSTRAINT "character_voice_actors_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_voice_actors" ADD CONSTRAINT "character_voice_actors_voiceActorId_fkey" FOREIGN KEY ("voiceActorId") REFERENCES "voice_actors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_voice_actors" ADD CONSTRAINT "character_voice_actors_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_studios" ADD CONSTRAINT "anime_studios_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_studios" ADD CONSTRAINT "anime_studios_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "studios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_staff" ADD CONSTRAINT "anime_staff_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anime_staff" ADD CONSTRAINT "anime_staff_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_tracks" ADD CONSTRAINT "music_tracks_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_episode_ranges" ADD CONSTRAINT "music_episode_ranges_musicTrackId_fkey" FOREIGN KEY ("musicTrackId") REFERENCES "music_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "award_categories" ADD CONSTRAINT "award_categories_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "award_editions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "award_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_voiceActorId_fkey" FOREIGN KEY ("voiceActorId") REFERENCES "voice_actors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_musicTrackId_fkey" FOREIGN KEY ("musicTrackId") REFERENCES "music_tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "studios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "award_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_voiceActorId_fkey" FOREIGN KEY ("voiceActorId") REFERENCES "voice_actors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_musicTrackId_fkey" FOREIGN KEY ("musicTrackId") REFERENCES "music_tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "studios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomination_suggestions" ADD CONSTRAINT "nomination_suggestions_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "votes" ADD CONSTRAINT "votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "votes" ADD CONSTRAINT "votes_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "award_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "votes" ADD CONSTRAINT "votes_nominationId_fkey" FOREIGN KEY ("nominationId") REFERENCES "nominations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vote_audit_logs" ADD CONSTRAINT "vote_audit_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "results_snapshots" ADD CONSTRAINT "results_snapshots_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "award_editions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "results_snapshots" ADD CONSTRAINT "results_snapshots_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "award_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "results_snapshots" ADD CONSTRAINT "results_snapshots_nominationId_fkey" FOREIGN KEY ("nominationId") REFERENCES "nominations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_importJobId_fkey" FOREIGN KEY ("importJobId") REFERENCES "import_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

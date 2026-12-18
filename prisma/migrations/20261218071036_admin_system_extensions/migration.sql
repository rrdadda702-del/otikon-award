-- AlterTable
ALTER TABLE "award_categories" ADD COLUMN     "eligibilityRequirements" TEXT;

-- AlterTable
ALTER TABLE "import_jobs" ADD COLUMN     "missingReport" JSONB,
ADD COLUMN     "triggeredBy" UUID;

-- CreateTable
CREATE TABLE "eligibility_history" (
    "id" UUID NOT NULL,
    "animeId" UUID NOT NULL,
    "previousStatus" "EligibilityStatus",
    "newStatus" "EligibilityStatus" NOT NULL,
    "reason" TEXT,
    "has2026Premiere" BOOLEAN NOT NULL DEFAULT false,
    "has2026Episodes" BOOLEAN NOT NULL DEFAULT false,
    "isRecap" BOOLEAN NOT NULL DEFAULT false,
    "reviewedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eligibility_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "database_backups" (
    "id" UUID NOT NULL,
    "filename" TEXT NOT NULL,
    "backupType" TEXT NOT NULL DEFAULT 'MANUAL',
    "format" TEXT NOT NULL DEFAULT 'JSON_SNAPSHOT',
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "checksumSha256" TEXT,
    "tableCounts" JSONB,
    "schemaVersion" TEXT,
    "errorMessage" TEXT,
    "createdBy" UUID,
    "verifiedAt" TIMESTAMP(3),
    "restoredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "database_backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "ipAddress" TEXT,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eligibility_history_animeId_createdAt_idx" ON "eligibility_history"("animeId", "createdAt");

-- CreateIndex
CREATE INDEX "eligibility_history_createdAt_idx" ON "eligibility_history"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "database_backups_filename_key" ON "database_backups"("filename");

-- CreateIndex
CREATE INDEX "database_backups_createdAt_idx" ON "database_backups"("createdAt");

-- CreateIndex
CREATE INDEX "database_backups_status_idx" ON "database_backups"("status");

-- CreateIndex
CREATE INDEX "login_attempts_identifier_createdAt_idx" ON "login_attempts"("identifier", "createdAt");

-- CreateIndex
CREATE INDEX "login_attempts_ipAddress_createdAt_idx" ON "login_attempts"("ipAddress", "createdAt");

-- AddForeignKey
ALTER TABLE "anime_eligibility" ADD CONSTRAINT "anime_eligibility_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_history" ADD CONSTRAINT "eligibility_history_animeId_fkey" FOREIGN KEY ("animeId") REFERENCES "anime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_history" ADD CONSTRAINT "eligibility_history_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "database_backups" ADD CONSTRAINT "database_backups_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

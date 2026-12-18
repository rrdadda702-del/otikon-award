-- AlterTable
ALTER TABLE "nominations" ADD COLUMN     "description" TEXT,
ADD COLUMN     "episodeId" UUID,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "sourceName" TEXT,
ADD COLUMN     "sourceUrl" TEXT,
ADD COLUMN     "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED';

-- AddForeignKey
ALTER TABLE "nominations" ADD CONSTRAINT "nominations_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "episodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

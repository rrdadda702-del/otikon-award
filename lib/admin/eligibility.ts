import { EligibilityStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from './audit';

export type ReviewInputStatus =
  | 'NEEDS_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'ELIGIBLE'
  | 'INELIGIBLE'
  | 'PROVISIONAL'
  | 'DELAYED';

export function normalizeEligibilityStatus(input: string): EligibilityStatus {
  const upper = input.trim().toUpperCase();
  switch (upper) {
    case 'APPROVED':
    case 'ELIGIBLE':
      return EligibilityStatus.ELIGIBLE;
    case 'REJECTED':
    case 'INELIGIBLE':
      return EligibilityStatus.INELIGIBLE;
    case 'PROVISIONAL':
      return EligibilityStatus.PROVISIONAL;
    case 'DELAYED':
      return EligibilityStatus.DELAYED;
    case 'NEEDS_REVIEW':
    default:
      return EligibilityStatus.NEEDS_REVIEW;
  }
}

export function getEligibilityDisplayStatus(status: EligibilityStatus | null | undefined): string {
  switch (status) {
    case EligibilityStatus.ELIGIBLE:
      return 'APPROVED';
    case EligibilityStatus.INELIGIBLE:
      return 'REJECTED';
    case EligibilityStatus.PROVISIONAL:
      return 'PROVISIONAL';
    case EligibilityStatus.DELAYED:
      return 'DELAYED';
    case EligibilityStatus.NEEDS_REVIEW:
    default:
      return 'NEEDS_REVIEW';
  }
}

export async function applyEligibilityDecision(params: {
  animeIds: string[];
  status: ReviewInputStatus;
  reason?: string | null;
  has2026Premiere?: boolean;
  has2026Episodes?: boolean;
  isRecap?: boolean;
  adminId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const canonicalStatus = normalizeEligibilityStatus(params.status);
  const now = new Date();

  const existingAnime = await prisma.anime.findMany({
    where: { id: { in: params.animeIds } },
    include: { eligibility: true },
  });

  if (existingAnime.length === 0) {
    return { updatedCount: 0, records: [] };
  }

  const results = await prisma.$transaction(async (tx) => {
    const updated = [];
    for (const anime of existingAnime) {
      const prev = anime.eligibility;
      const previousStatus = prev?.status ?? null;
      const nextPremiere = params.has2026Premiere ?? prev?.has2026Premiere ?? false;
      const nextEpisodes = params.has2026Episodes ?? prev?.has2026Episodes ?? false;
      const nextRecap = params.isRecap ?? prev?.isRecap ?? anime.isRecap ?? false;
      const nextReason =
        params.reason !== undefined ? params.reason : prev?.reason ?? null;

      const saved = await tx.animeEligibility.upsert({
        where: { animeId: anime.id },
        create: {
          animeId: anime.id,
          status: canonicalStatus,
          reason: nextReason,
          has2026Premiere: nextPremiere,
          has2026Episodes: nextEpisodes,
          isRecap: nextRecap,
          reviewedBy: params.adminId,
          reviewedAt: now,
        },
        update: {
          status: canonicalStatus,
          reason: nextReason,
          has2026Premiere: nextPremiere,
          has2026Episodes: nextEpisodes,
          isRecap: nextRecap,
          reviewedBy: params.adminId,
          reviewedAt: now,
        },
      });

      if (params.isRecap !== undefined && params.isRecap !== anime.isRecap) {
        await tx.anime.update({
          where: { id: anime.id },
          data: { isRecap: params.isRecap },
        });
      }

      await tx.eligibilityHistory.create({
        data: {
          animeId: anime.id,
          previousStatus,
          newStatus: canonicalStatus,
          reason: nextReason,
          has2026Premiere: nextPremiere,
          has2026Episodes: nextEpisodes,
          isRecap: nextRecap,
          reviewedBy: params.adminId,
        },
      });

      await recordAuditLog(
        {
          adminId: params.adminId,
          action:
            existingAnime.length > 1
              ? 'ELIGIBILITY_BULK_REVIEW'
              : 'ELIGIBILITY_REVIEW',
          entityType: 'ANIME_ELIGIBILITY',
          entityId: anime.id,
          summary: `${anime.titleEnglish || anime.titleRomaji}: ${previousStatus || 'NONE'} -> ${canonicalStatus}`,
          before: prev
            ? {
                status: prev.status,
                reason: prev.reason,
                has2026Premiere: prev.has2026Premiere,
                has2026Episodes: prev.has2026Episodes,
                isRecap: prev.isRecap,
              }
            : null,
          after: {
            status: canonicalStatus,
            reason: nextReason,
            has2026Premiere: nextPremiere,
            has2026Episodes: nextEpisodes,
            isRecap: nextRecap,
          },
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
        },
        tx
      );

      updated.push(saved);
    }
    return updated;
  });

  return { updatedCount: results.length, records: results };
}

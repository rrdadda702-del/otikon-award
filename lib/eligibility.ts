import type { EligibilityStatus } from '@prisma/client';

export type EligibilityEvaluationInput = {
  releaseYear?: number | null;
  startDate?: Date | null;
  endDate?: Date | null;
  format?: string | null;
  status?: string | null;
  title?: string;
  synopsis?: string | null;
  episodeAirDates?: Date[];
};

export type EligibilityEvaluationResult = {
  status: EligibilityStatus;
  has2026Premiere: boolean;
  has2026Episodes: boolean;
  isRecap: boolean;
  reason: string;
};

const START_2026 = new Date('2026-01-01T00:00:00.000Z');
const END_2026 = new Date('2026-12-31T23:59:59.999Z');

export function evaluate2026Eligibility(input: EligibilityEvaluationInput): EligibilityEvaluationResult {
  const titleLower = (input.title || '').toLowerCase();
  const synopsisLower = (input.synopsis || '').toLowerCase();
  const isRecap =
    /\brecap\b|\bsummary\b|\bcompilation\b|\bsoushuuhen\b/.test(titleLower) ||
    /\brecap of\b|\bcompilation film\b/.test(synopsisLower);

  const startYear = input.startDate ? input.startDate.getUTCFullYear() : input.releaseYear ?? null;
  const endYear = input.endDate ? input.endDate.getUTCFullYear() : null;

  const has2026Premiere =
    (input.startDate && input.startDate >= START_2026 && input.startDate <= END_2026) ||
    input.releaseYear === 2026;

  const has2026AirDates = (input.episodeAirDates || []).some(
    (d) => d >= START_2026 && d <= END_2026
  );

  const overlaps2026 =
    Boolean(has2026Premiere) ||
    has2026AirDates ||
    Boolean(startYear && startYear <= 2026 && (!endYear || endYear >= 2026) && input.status === 'RELEASING');

  if (input.status === 'NOT_YET_RELEASED' && startYear && startYear >= 2027) {
    return {
      status: 'DELAYED',
      has2026Premiere: false,
      has2026Episodes: false,
      isRecap,
      reason: `Delayed/scheduled for ${startYear}; does not qualify as a 2026 premiere.`,
    };
  }

  if (startYear && startYear > 2026) {
    return {
      status: 'DELAYED',
      has2026Premiere: false,
      has2026Episodes: false,
      isRecap,
      reason: `Premiere year (${startYear}) falls after the 2026 eligibility window.`,
    };
  }

  if (endYear && endYear < 2026 && !has2026AirDates) {
    return {
      status: 'INELIGIBLE',
      has2026Premiere: false,
      has2026Episodes: false,
      isRecap,
      reason: `Completed in ${endYear} before the 2026 eligibility window.`,
    };
  }

  if (isRecap) {
    return {
      status: 'NEEDS_REVIEW',
      has2026Premiere: Boolean(has2026Premiere),
      has2026Episodes: has2026AirDates,
      isRecap: true,
      reason: 'Flagged as potential recap/compilation; requires administrator review.',
    };
  }

  if (has2026Premiere && (input.format === 'MOVIE' || input.format === 'TV' || input.format === 'ONA' || input.format === 'OVA' || input.format === 'SPECIAL' || input.format === 'TV_SHORT')) {
    return {
      status: 'PROVISIONAL',
      has2026Premiere: true,
      has2026Episodes: true,
      isRecap: false,
      reason: '2026 premiere detected; provisionally eligible pending final administrator confirmation.',
    };
  }

  if (overlaps2026) {
    return {
      status: 'NEEDS_REVIEW',
      has2026Premiere: Boolean(has2026Premiere),
      has2026Episodes: has2026AirDates,
      isRecap: false,
      reason: 'Continuing or multi-year entry; verify confirmed 2026 episode air dates.',
    };
  }

  return {
    status: 'NEEDS_REVIEW',
    has2026Premiere: false,
    has2026Episodes: false,
    isRecap: false,
    reason: 'Insufficient release date metadata; requires administrator review.',
  };
}

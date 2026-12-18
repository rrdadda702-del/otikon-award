import { describe, expect, it } from 'vitest';
import { computeCategoryStandings } from '@/lib/results';

describe('Results Calculation & Tie Handling', () => {
  it('computes exact percentages, single winner, and runner-ups', () => {
    const standings = computeCategoryStandings([
      { id: '1', nomineeLabel: 'Alpha', nomineeSubtitle: null, imageUrl: null, voteCount: 60 },
      { id: '2', nomineeLabel: 'Beta', nomineeSubtitle: null, imageUrl: null, voteCount: 30 },
      { id: '3', nomineeLabel: 'Gamma', nomineeSubtitle: null, imageUrl: null, voteCount: 10 },
    ]);

    expect(standings[0]).toMatchObject({ nomineeLabel: 'Alpha', rank: 1, percentage: 60, isWinner: true, isTie: false });
    expect(standings[1]).toMatchObject({ nomineeLabel: 'Beta', rank: 2, percentage: 30, isWinner: false, isTie: false });
    expect(standings[2]).toMatchObject({ nomineeLabel: 'Gamma', rank: 3, percentage: 10, isWinner: false, isTie: false });
  });

  it('produces shared winners when top vote counts are tied', () => {
    const standings = computeCategoryStandings([
      { id: '1', nomineeLabel: 'Anime A', nomineeSubtitle: null, imageUrl: null, voteCount: 50 },
      { id: '2', nomineeLabel: 'Anime B', nomineeSubtitle: null, imageUrl: null, voteCount: 50 },
      { id: '3', nomineeLabel: 'Anime C', nomineeSubtitle: null, imageUrl: null, voteCount: 25 },
    ]);

    const winners = standings.filter((s) => s.isWinner);
    expect(winners).toHaveLength(2);
    expect(winners.every((w) => w.isTie && w.rank === 1 && w.percentage === 40)).toBe(true);
    expect(standings[2]).toMatchObject({ nomineeLabel: 'Anime C', rank: 3, percentage: 20, isWinner: false });
  });

  it('handles zero-vote categories without division by zero', () => {
    const standings = computeCategoryStandings([
      { id: '1', nomineeLabel: 'Anime A', nomineeSubtitle: null, imageUrl: null, voteCount: 0 },
    ]);
    expect(standings[0].percentage).toBe(0);
    expect(standings[0].isWinner).toBe(false);
  });
});

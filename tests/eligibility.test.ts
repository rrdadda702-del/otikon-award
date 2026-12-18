import { describe, expect, it } from 'vitest';
import { evaluate2026Eligibility } from '@/lib/eligibility';

describe('2026 Eligibility Engine', () => {
  it('marks a 2026 TV premiere as PROVISIONAL', () => {
    const res = evaluate2026Eligibility({
      releaseYear: 2026,
      startDate: new Date('2026-01-12T00:00:00Z'),
      format: 'TV',
      status: 'FINISHED',
      title: 'Frieren Season 2',
    });
    expect(res.status).toBe('PROVISIONAL');
    expect(res.has2026Premiere).toBe(true);
    expect(res.isRecap).toBe(false);
  });

  it('marks a delayed 2027 release as DELAYED', () => {
    const res = evaluate2026Eligibility({
      releaseYear: 2027,
      startDate: new Date('2027-01-10T00:00:00Z'),
      format: 'TV',
      status: 'NOT_YET_RELEASED',
      title: 'Future 2027 Title',
    });
    expect(res.status).toBe('DELAYED');
    expect(res.has2026Premiere).toBe(false);
  });

  it('marks pre-2026 completed anime as INELIGIBLE', () => {
    const res = evaluate2026Eligibility({
      releaseYear: 2024,
      startDate: new Date('2024-10-01T00:00:00Z'),
      endDate: new Date('2025-03-25T00:00:00Z'),
      format: 'TV',
      status: 'FINISHED',
      title: 'Older Anime',
    });
    expect(res.status).toBe('INELIGIBLE');
  });

  it('flags recap movies for administrator review', () => {
    const res = evaluate2026Eligibility({
      releaseYear: 2026,
      startDate: new Date('2026-05-01T00:00:00Z'),
      format: 'MOVIE',
      status: 'RELEASED',
      title: 'Series Recap Movie',
    });
    expect(res.status).toBe('NEEDS_REVIEW');
    expect(res.isRecap).toBe(true);
  });

  it('evaluates continuing anime with 2026 episodes', () => {
    const res = evaluate2026Eligibility({
      releaseYear: 2025,
      startDate: new Date('2025-10-05T00:00:00Z'),
      format: 'TV',
      status: 'RELEASING',
      episodeAirDates: [new Date('2026-02-01T00:00:00Z')],
      title: 'Continuing Show',
    });
    expect(res.status).toBe('NEEDS_REVIEW');
    expect(res.has2026Episodes).toBe(true);
  });
});

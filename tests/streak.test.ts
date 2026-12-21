import { describe, expect, it } from 'vitest';
import { addDays, formatDateRange } from '../lib/date';
import {
  buildHeatmap,
  computeStreakStats,
  normalizeContributionDays,
} from '../lib/streak';
import type { ContributionDay } from '../lib/types';

function makeDays(start: string, counts: number[]): ContributionDay[] {
  return counts.map((count, index) => ({
    date: addDays(start, index),
    count,
  }));
}

describe('normalizeContributionDays', () => {
  it('sorts, deduplicates, and fills missing days with zero', () => {
    const result = normalizeContributionDays([
      { date: '2026-01-03', count: 2 },
      { date: '2026-01-01', count: 1 },
      { date: '2026-01-03', count: 4 },
    ]);

    expect(result).toEqual([
      { date: '2026-01-01', count: 1 },
      { date: '2026-01-02', count: 0 },
      { date: '2026-01-03', count: 4 },
    ]);
  });

  it('returns an empty list for empty or invalid input', () => {
    expect(normalizeContributionDays([])).toEqual([]);
    expect(
      normalizeContributionDays([{ date: 'not-a-day', count: 3 }]),
    ).toEqual([]);
  });
});

describe('computeStreakStats', () => {
  it('counts a streak that includes today', () => {
    const stats = computeStreakStats(
      makeDays('2026-12-18', [1, 0, 2, 3, 4]),
    );

    expect(stats.currentStreak).toBe(3);
    expect(stats.currentStart).toBe('2026-12-20');
    expect(stats.currentEnd).toBe('2026-12-22');
    expect(stats.longestStreak).toBe(3);
    expect(stats.totalContributions).toBe(10);
    expect(stats.firstDate).toBe('2026-12-18');
    expect(stats.lastDate).toBe('2026-12-22');
  });

  it('gives today a grace period when today has no contributions yet', () => {
    const stats = computeStreakStats(
      makeDays('2026-12-18', [1, 2, 3, 4, 0]),
    );

    expect(stats.currentStreak).toBe(4);
    expect(stats.currentStart).toBe('2026-12-18');
    expect(stats.currentEnd).toBe('2026-12-21');
    expect(stats.longestStreak).toBe(4);
  });

  it('ends the current streak when both today and yesterday are empty', () => {
    const stats = computeStreakStats(
      makeDays('2026-12-18', [1, 2, 3, 0, 0]),
    );

    expect(stats.currentStreak).toBe(0);
    expect(stats.currentStart).toBeNull();
    expect(stats.currentEnd).toBeNull();
    expect(stats.longestStreak).toBe(3);
    expect(stats.longestStart).toBe('2026-12-18');
    expect(stats.longestEnd).toBe('2026-12-20');
  });

  it('keeps the earliest streak when longest streaks tie', () => {
    const stats = computeStreakStats(
      makeDays('2026-12-01', [1, 1, 0, 2, 2, 0, 3, 3, 3]),
    );

    expect(stats.longestStreak).toBe(3);
    expect(stats.longestStart).toBe('2026-12-07');
    expect(stats.longestEnd).toBe('2026-12-09');
    expect(stats.currentStreak).toBe(3);
    expect(stats.currentStart).toBe('2026-12-07');
    expect(stats.currentEnd).toBe('2026-12-09');
  });

  it('handles a completely empty year', () => {
    const stats = computeStreakStats(
      makeDays('2026-12-18', [0, 0, 0, 0, 0]),
    );

    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(0);
    expect(stats.longestStart).toBeNull();
    expect(stats.longestEnd).toBeNull();
    expect(stats.totalContributions).toBe(0);
  });

  it('handles no days at all', () => {
    const stats = computeStreakStats([]);
    expect(stats).toEqual({
      currentStreak: 0,
      currentStart: null,
      currentEnd: null,
      longestStreak: 0,
      longestStart: null,
      longestEnd: null,
      totalContributions: 0,
      firstDate: null,
      lastDate: null,
      activeDays: 0,
      averagePerDay: 0,
      bestDay: null,
      trackedDays: 0,
    });
  });

  it('reports active days, average output, and the best day', () => {
    const stats = computeStreakStats(makeDays('2026-12-18', [1, 0, 6, 2, 3]));

    expect(stats.activeDays).toBe(4);
    expect(stats.trackedDays).toBe(5);
    expect(stats.averagePerDay).toBeCloseTo(3);
    expect(stats.bestDay).toEqual({ date: '2026-12-20', count: 6 });
  });

  it('treats gaps in the calendar as zero-contribution days', () => {
    const stats = computeStreakStats([
      { date: '2026-12-18', count: 2 },
      { date: '2026-12-21', count: 5 },
    ]);

    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(1);
    expect(stats.totalContributions).toBe(7);
    expect(stats.lastDate).toBe('2026-12-21');
  });
});

describe('formatDateRange', () => {
  it('formats ranges within one month, year, and across years', () => {
    expect(formatDateRange('2026-12-15', '2026-12-21')).toBe(
      'Dec 15 – 21, 2026',
    );
    expect(formatDateRange('2026-11-29', '2026-12-05')).toBe(
      'Nov 29 – Dec 5, 2026',
    );
    expect(formatDateRange('2025-12-20', '2026-01-04')).toBe(
      'Dec 20, 2025 – Jan 4, 2026',
    );
    expect(formatDateRange('2026-12-21', '2026-12-21')).toBe(
      'Dec 21, 2026',
    );
    expect(formatDateRange(null, '2026-12-21')).toBe('');
  });
});

describe('buildHeatmap', () => {
  it('aligns cells into Sunday-first week columns ending on the latest day', () => {
    const days = makeDays('2026-01-01', Array.from({ length: 355 }, (_, i) => i % 7));
    const heatmap = buildHeatmap(days, 30);

    expect(heatmap.weeks).toBe(30);
    expect(heatmap.cells.length).toBeGreaterThan(200);

    // 2026-12-21 is a Monday: last cell sits in the final column, row 1.
    const lastCell = heatmap.cells[heatmap.cells.length - 1];
    expect(lastCell.date).toBe('2026-12-21');
    expect(lastCell.col).toBe(29);
    expect(lastCell.row).toBe(1);

    for (const cell of heatmap.cells) {
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(30);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(7);
      expect(cell.level).toBeGreaterThanOrEqual(0);
      expect(cell.level).toBeLessThanOrEqual(4);
    }

    const emptyDays = heatmap.cells.filter((cell) => cell.count === 0);
    expect(emptyDays.every((cell) => cell.level === 0)).toBe(true);
    const activeDays = heatmap.cells.filter((cell) => cell.count > 0);
    expect(activeDays.some((cell) => cell.level === 4)).toBe(true);
  });

  it('returns an empty grid when there is no data', () => {
    expect(buildHeatmap([], 30)).toEqual({ weeks: 30, cells: [] });
  });
});

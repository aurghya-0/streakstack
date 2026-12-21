import { addDays, dayOfWeek, dayToUtc, startOfWeek, utcToDay } from './date';
import type { ContributionDay, StreakStats } from './types';

/**
 * Sorts contribution days, removes duplicates, and fills any missing calendar
 * days with zero so streak calculations always walk consecutive days.
 */
export function normalizeContributionDays(
  days: ContributionDay[],
): ContributionDay[] {
  const byDate = new Map<string, number>();

  for (const day of days) {
    if (!day || typeof day.date !== 'string' || Number.isNaN(dayToUtc(day.date))) {
      continue;
    }
    const count = Number.isFinite(day.count)
      ? Math.max(0, Math.trunc(day.count))
      : 0;
    byDate.set(day.date, count);
  }

  if (byDate.size === 0) return [];

  const sortedDates = [...byDate.keys()].sort();
  const first = dayToUtc(sortedDates[0]);
  const last = dayToUtc(sortedDates[sortedDates.length - 1]);
  const filled: ContributionDay[] = [];

  for (let timestamp = first; timestamp <= last; timestamp += 24 * 60 * 60 * 1000) {
    const date = utcToDay(timestamp);
    filled.push({ date, count: byDate.get(date) ?? 0 });
  }

  return filled;
}

/**
 * Computes current streak, longest streak, and total contributions.
 *
 * Today gets a grace period: if the most recent day has no contributions yet,
 * an unbroken streak through yesterday is still considered current.
 */
export function computeStreakStats(days: ContributionDay[]): StreakStats {
  const normalized = normalizeContributionDays(days);
  const total = normalized.length;

  if (total === 0) {
    return {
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
    };
  }

  let totalContributions = 0;
  let activeDays = 0;
  let bestDay: { date: string; count: number } | null = null;
  let longestStreak = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;
  let runLength = 0;
  let runStart: string | null = null;

  for (const day of normalized) {
    totalContributions += day.count;
    if (day.count > 0) {
      activeDays += 1;
      if (!bestDay || day.count > bestDay.count) {
        bestDay = { date: day.date, count: day.count };
      }
      if (runLength === 0) runStart = day.date;
      runLength += 1;
      if (runLength > longestStreak) {
        longestStreak = runLength;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      runLength = 0;
      runStart = null;
    }
  }

  // Walk backwards from today (or yesterday if today has no contributions yet).
  let cursor = total - 1;
  if (normalized[cursor].count === 0) cursor -= 1;

  let currentStreak = 0;
  let currentStart: string | null = null;
  let currentEnd: string | null = null;

  while (cursor >= 0 && normalized[cursor].count > 0) {
    if (currentEnd === null) currentEnd = normalized[cursor].date;
    currentStart = normalized[cursor].date;
    currentStreak += 1;
    cursor -= 1;
  }

  return {
    currentStreak,
    currentStart,
    currentEnd,
    longestStreak,
    longestStart,
    longestEnd,
    totalContributions,
    firstDate: normalized[0].date,
    lastDate: normalized[total - 1].date,
    activeDays,
    averagePerDay: activeDays > 0 ? totalContributions / activeDays : 0,
    bestDay,
    trackedDays: total,
  };
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  count: number;
  level: HeatLevel;
  /** Column index, 0 = oldest week. */
  col: number;
  /** Row index, 0 = Sunday. */
  row: number;
}

export interface HeatmapData {
  weeks: number;
  cells: HeatmapCell[];
}

function quantile(sorted: number[], p: number): number {
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p)),
  );
  return sorted[index];
}

/**
 * Builds a GitHub-style calendar grid for the trailing number of weeks,
 * ending on the most recent day in the contribution data.
 */
export function buildHeatmap(
  days: ContributionDay[],
  weeks = 30,
): HeatmapData {
  const normalized = normalizeContributionDays(days);
  if (normalized.length === 0 || weeks <= 0) {
    return { weeks, cells: [] };
  }

  const endDate = normalized[normalized.length - 1].date;
  const weekStart = startOfWeek(endDate);
  const gridStart = addDays(weekStart, -(weeks - 1) * 7);
  const countByDate = new Map(normalized.map((day) => [day.date, day.count]));

  const rawCells: Array<{ date: string; count: number; col: number; row: number }> = [];

  for (let col = 0; col < weeks; col++) {
    for (let row = 0; row < 7; row++) {
      const date = addDays(gridStart, col * 7 + row);
      if (date > endDate) continue;
      const count = countByDate.get(date);
      if (count === undefined) continue;
      rawCells.push({ date, count, col, row });
    }
  }

  const positive = rawCells
    .map((cell) => cell.count)
    .filter((count) => count > 0)
    .sort((a, b) => a - b);

  const thresholds =
    positive.length > 0
      ? [quantile(positive, 0.25), quantile(positive, 0.5), quantile(positive, 0.75)]
      : [];

  const cells: HeatmapCell[] = rawCells.map((cell) => {
    let level: HeatLevel = 0;
    if (cell.count > 0) {
      level = Math.min(
        4,
        1 + thresholds.filter((threshold) => cell.count > threshold).length,
      ) as HeatLevel;
    }
    return { ...cell, level };
  });

  return { weeks, cells };
}

/** Number of days between two calendar days (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((dayToUtc(b) - dayToUtc(a)) / (24 * 60 * 60 * 1000));
}

/** Exposed for tests and for callers that want the weekday of the last day. */
export function weekdayOf(date: string): number {
  return dayOfWeek(date);
}

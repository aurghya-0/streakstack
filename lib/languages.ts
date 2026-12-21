import { normalizeHex } from './colors';
import type {
  LanguageStat,
  LanguageSummary,
  RepoLanguageData,
} from './types';
import LANGUAGE_COLORS_RAW from './language-colors.json';

const FALLBACK_PALETTE = [
  '#f97316',
  '#60a5fa',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#facc15',
  '#22d3ee',
  '#fb7185',
] as const;

const languageColorMap = new Map<string, string>(
  Object.entries(LANGUAGE_COLORS_RAW as Record<string, string>).map(
    ([name, color]) => [name.toLowerCase(), color.toLowerCase()],
  ),
);

function hashName(name: string): number {
  let hash = 2166136261;
  for (let index = 0; index < name.length; index++) {
    hash ^= name.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Returns the GitHub Linguist color for a language, falling back to a stable
 * palette color for languages GitHub does not assign a color to.
 */
export function getLanguageColor(name: string): string {
  const known = languageColorMap.get(name.trim().toLowerCase());
  if (known) return known;
  return FALLBACK_PALETTE[hashName(name.trim().toLowerCase()) % FALLBACK_PALETTE.length];
}

export interface AggregateLanguagesOptions {
  partial?: boolean;
  /** Overrides the repository count shown in the card footer. */
  reposScanned?: number;
}

/**
 * Sums language bytes across repositories and turns them into sorted
 * percentages of the total code base.
 */
export function aggregateLanguages(
  repos: RepoLanguageData[],
  options: AggregateLanguagesOptions = {},
): LanguageSummary {
  const totals = new Map<
    string,
    { bytes: number; explicitColor: string | null }
  >();

  for (const repo of repos) {
    if (!repo || !Array.isArray(repo.languages)) continue;
    for (const language of repo.languages) {
      if (!language || typeof language.name !== 'string') continue;
      const name = language.name.trim();
      const bytes = Number(language.bytes);
      if (!name || !Number.isFinite(bytes) || bytes <= 0) continue;

      const existing = totals.get(name);
      const explicitColor = normalizeHex(language.color ?? '');
      if (existing) {
        existing.bytes += bytes;
        if (!existing.explicitColor && explicitColor) {
          existing.explicitColor = explicitColor;
        }
      } else {
        totals.set(name, { bytes, explicitColor });
      }
    }
  }

  let totalBytes = 0;
  for (const entry of totals.values()) totalBytes += entry.bytes;

  const languages: LanguageStat[] = [...totals.entries()]
    .map(([name, entry]) => ({
      name,
      color: entry.explicitColor ?? getLanguageColor(name),
      bytes: entry.bytes,
      percent: totalBytes > 0 ? (entry.bytes / totalBytes) * 100 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));

  return {
    languages,
    totalBytes,
    reposScanned: options.reposScanned ?? repos.length,
    partial: options.partial ?? false,
  };
}

export function truncateLanguageName(name: string, maxLength = 24): string {
  const clean = name.trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function formatPercent(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return '0.0%';
  if (percent < 0.05) return '<0.1%';
  return `${percent.toFixed(1)}%`;
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** Formats a byte count into a compact human-readable size. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';

  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }

  const digits = unit === 0 ? 0 : value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${BYTE_UNITS[unit]}`;
}

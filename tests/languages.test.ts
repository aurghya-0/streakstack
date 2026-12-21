import { describe, expect, it } from 'vitest';
import {
  aggregateLanguages,
  formatBytes,
  formatPercent,
  getLanguageColor,
  truncateLanguageName,
} from '../lib/languages';
import type { RepoLanguageData } from '../lib/types';

const repos: RepoLanguageData[] = [
  {
    repo: 'alpha',
    languages: [
      { name: 'TypeScript', bytes: 600, color: null },
      { name: 'CSS', bytes: 100, color: null },
    ],
  },
  {
    repo: 'beta',
    languages: [
      { name: 'TypeScript', bytes: 200, color: '#3178c6' },
      { name: 'Rust', bytes: 100, color: null },
    ],
  },
  { repo: 'empty', languages: [] },
];

describe('aggregateLanguages', () => {
  it('sums bytes, sorts descending, and computes percentages', () => {
    const summary = aggregateLanguages(repos);

    expect(summary.totalBytes).toBe(1000);
    expect(summary.reposScanned).toBe(3);
    expect(summary.partial).toBe(false);
    expect(summary.languages.map((language) => language.name)).toEqual([
      'TypeScript',
      'CSS',
      'Rust',
    ]);
    expect(summary.languages[0]).toMatchObject({
      name: 'TypeScript',
      bytes: 800,
      percent: 80,
      color: '#3178c6',
    });
    expect(summary.languages[1].percent).toBeCloseTo(10);
    expect(summary.languages[2].percent).toBeCloseTo(10);
  });

  it('looks up known Linguist colors and falls back for unknown names', () => {
    const summary = aggregateLanguages([
      {
        repo: 'x',
        languages: [
          { name: 'Rust', bytes: 10 },
          { name: 'MadeUpLang', bytes: 10 },
        ],
      },
    ]);

    const rust = summary.languages.find((language) => language.name === 'Rust');
    const unknown = summary.languages.find(
      (language) => language.name === 'MadeUpLang',
    );
    expect(rust?.color).toBe('#dea584');
    expect(unknown?.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(unknown?.color).toBe(getLanguageColor('MadeUpLang'));
  });

  it('ignores invalid entries and supports partial metadata', () => {
    const summary = aggregateLanguages(
      [
        {
          repo: 'x',
          languages: [
            { name: 'Go', bytes: 50 },
            { name: 'Go', bytes: -10 },
            { name: '', bytes: 100 },
          ],
        },
      ],
      { partial: true, reposScanned: 12 },
    );

    expect(summary.languages).toHaveLength(1);
    expect(summary.totalBytes).toBe(50);
    expect(summary.reposScanned).toBe(12);
    expect(summary.partial).toBe(true);
  });

  it('handles no language data', () => {
    const summary = aggregateLanguages([]);
    expect(summary.languages).toEqual([]);
    expect(summary.totalBytes).toBe(0);
    expect(summary.reposScanned).toBe(0);
  });
});

describe('language display helpers', () => {
  it('truncates long names with an ellipsis', () => {
    expect(truncateLanguageName('Jupyter Notebook')).toBe('Jupyter Notebook');
    expect(truncateLanguageName('Extremely Long Language Name')).toBe(
      'Extremely Long Language…',
    );
  });

  it('formats percentages with one decimal and a tiny-share fallback', () => {
    expect(formatPercent(82.94)).toBe('82.9%');
    expect(formatPercent(100)).toBe('100.0%');
    expect(formatPercent(0.02)).toBe('<0.1%');
    expect(formatPercent(0)).toBe('0.0%');
  });

  it('formats byte totals compactly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
    expect(formatBytes(1024 ** 3 * 1.25)).toBe('1.3 GB');
  });
});

import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';
import { WidgetError } from '../lib/errors';
import { aggregateLanguages } from '../lib/languages';
import { parseWidgetOptions } from '../lib/options';
import {
  escapeXml,
  renderErrorCard,
  renderWidget,
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
} from '../lib/render';
import { computeStreakStats } from '../lib/streak';
import { resolveTheme } from '../lib/themes';
import type { ContributionDay, WidgetData } from '../lib/types';

function makeData(): WidgetData {
  const days: ContributionDay[] = [
    { date: '2026-12-18', count: 2 },
    { date: '2026-12-19', count: 0 },
    { date: '2026-12-20', count: 3 },
    { date: '2026-12-21', count: 4 },
  ];

  return {
    username: 'octocat',
    days,
    streak: computeStreakStats(days),
    languages: aggregateLanguages(
      [
        {
          repo: 'a',
          languages: [
            { name: 'TypeScript', bytes: 700 },
            { name: 'A&B <Script>', bytes: 200 },
            { name: 'Rust', bytes: 100 },
          ],
        },
      ],
      { reposScanned: 4 },
    ),
  };
}

function renderToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 860 },
    font: { loadSystemFonts: true },
  });
  return Buffer.from(resvg.render().asPng());
}

describe('renderWidget', () => {
  it('renders a valid, self-contained SVG with both panels', () => {
    const data = makeData();
    const options = parseWidgetOptions(new URLSearchParams('username=octocat'));
    const svg = renderWidget(data, options);

    expect(svg).toContain(`width="${WIDGET_WIDTH}"`);
    expect(svg).toContain(`height="${WIDGET_HEIGHT}"`);
    expect(svg).toContain('viewBox="0 0 860 344"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('CODING STREAK');
    expect(svg).toContain('MOST USED LANGUAGES');
    expect(svg).toContain('>2</text>');
    expect(svg).toContain('day streak');
    expect(svg).toContain('Dec 20 – 21, 2026');
    expect(svg).toContain('TypeScript');
    expect(svg).toContain('70.0%');
    expect(svg).toContain('A&amp;B &lt;Script&gt;');
    expect(svg).not.toContain('A&B <Script>');
    expect(svg).toContain('By code bytes across 4 public repos');
    expect(svg).not.toContain('<script');
    expect(svg).toContain('<title id="ss-title">');
  });

  it('renders PNG output with resvg for multiple themes', () => {
    const data = makeData();
    for (const theme of ['dark', 'light', 'tokyonight', 'radical']) {
      const options = parseWidgetOptions(
        new URLSearchParams(`username=octocat&theme=${theme}`),
      );
      const png = renderToPng(renderWidget(data, options));
      expect(png.byteLength).toBeGreaterThan(5_000);
    }
  });

  it('respects langs_count and custom colors', () => {
    const data = makeData();
    const options = parseWidgetOptions(
      new URLSearchParams(
        'username=octocat&langs_count=1&accent=ff5500&bg=101010',
      ),
    );
    const svg = renderWidget(data, options);

    expect(svg).toContain('TypeScript');
    expect(svg).toContain('70.0%');
    expect(svg).not.toContain('A&amp;B');
    expect(svg).not.toContain('Rust');
    expect(svg).toContain('#ff5500');
    expect(svg).toContain('#101010');
  });

  it('renders an empty language state and zero-streak copy', () => {
    const data: WidgetData = {
      username: 'newbie',
      days: [{ date: '2026-12-21', count: 0 }],
      streak: computeStreakStats([{ date: '2026-12-21', count: 0 }]),
      languages: aggregateLanguages([], { reposScanned: 0 }),
    };
    const options = parseWidgetOptions(new URLSearchParams('username=newbie'));
    const svg = renderWidget(data, options);

    expect(svg).toContain('No active streak right now');
    expect(svg).toContain('No contributions yet');
    expect(svg).toContain('No public language data yet');
    expect(svg).not.toContain('Sampled from');
    expect(renderToPng(svg).byteLength).toBeGreaterThan(5_000);
  });

  it('uses the sampled footer for partial language data', () => {
    const data = makeData();
    data.languages = { ...data.languages, partial: true, reposScanned: 12 };
    const options = parseWidgetOptions(new URLSearchParams('username=octocat'));
    const svg = renderWidget(data, options);
    expect(svg).toContain('Sampled from 12 recent public repos');
  });

  it('renders the streak-only variant with extra stats', () => {
    const data = makeData();
    const options = parseWidgetOptions(
      new URLSearchParams('username=octocat&variant=streak'),
    );
    const svg = renderWidget(data, options);

    expect(svg).toContain('CODING STREAK');
    expect(svg).not.toContain('MOST USED LANGUAGES');
    expect(svg).toContain('LONGEST STREAK');
    expect(svg).toContain('TOTAL CONTRIBUTIONS');
    expect(svg).toContain('ACTIVE DAYS');
    expect(svg).toContain('BEST DAY');
    expect(svg).toContain('52-WEEK OVERVIEW');
    expect(svg).toContain('per active day');
    expect(svg).toContain('Less');
    expect(svg).toContain('More');
    expect(renderToPng(svg).byteLength).toBeGreaterThan(5_000);
  });

  it('renders the languages-only variant with a donut chart', () => {
    const data = makeData();
    const options = parseWidgetOptions(
      new URLSearchParams('username=octocat&variant=languages&langs_count=1'),
    );
    const svg = renderWidget(data, options);

    expect(svg).toContain('MOST USED LANGUAGES');
    expect(svg).not.toContain('CODING STREAK');
    expect(svg).toContain('TypeScript');
    expect(svg).toContain('70.0%');
    expect(svg).toContain('of tracked bytes');
    expect(svg).toContain('3 languages · 1000 B tracked');
    // Top language plus the remaining languages as one "other" arc.
    expect(svg.match(/stroke-dasharray/g)?.length).toBe(2);
    expect(renderToPng(svg).byteLength).toBeGreaterThan(5_000);
  });

  it('renders empty states in every variant', () => {
    const days: ContributionDay[] = [{ date: '2026-12-21', count: 0 }];
    const data: WidgetData = {
      username: 'newbie',
      days,
      streak: computeStreakStats(days),
      languages: aggregateLanguages([], { reposScanned: 0 }),
    };

    const streakSvg = renderWidget(
      data,
      parseWidgetOptions(new URLSearchParams('username=newbie&variant=streak')),
    );
    expect(streakSvg).toContain('No active streak right now');
    expect(streakSvg).toContain('No contributions yet');
    expect(renderToPng(streakSvg).byteLength).toBeGreaterThan(5_000);

    const languagesSvg = renderWidget(
      data,
      parseWidgetOptions(
        new URLSearchParams('username=newbie&variant=languages'),
      ),
    );
    expect(languagesSvg).toContain('No public language data yet');
    expect(renderToPng(languagesSvg).byteLength).toBeGreaterThan(5_000);
  });

  it('formats large totals with separators', () => {
    const days: ContributionDay[] = [
      { date: '2026-12-20', count: 1200 },
      { date: '2026-12-21', count: 2345 },
    ];
    const data: WidgetData = {
      username: 'octocat',
      days,
      streak: computeStreakStats(days),
      languages: aggregateLanguages([]),
    };
    const options = parseWidgetOptions(new URLSearchParams('username=octocat'));
    const svg = renderWidget(data, options);
    expect(svg).toContain('3,545');
    expect(svg).toContain('2 days');
  });
});

describe('renderErrorCard', () => {
  it('renders an escaped, themed error card', () => {
    const error = new WidgetError(
      'invalid-option',
      'Unknown theme "<neon>". Choose a real one & try again.',
    );
    const svg = renderErrorCard(error, resolveTheme('light'));

    expect(svg).toContain('width="860"');
    expect(svg).toContain('Invalid widget option');
    expect(svg).toContain('Unknown theme &quot;&lt;neon&gt;&quot;.');
    expect(svg).not.toContain('<neon>');
    expect(renderToPng(svg).byteLength).toBeGreaterThan(3_000);
  });

  it('wraps long error messages and grows the card', () => {
    const error = new WidgetError('upstream-error', 'word '.repeat(80).trim());
    const svg = renderErrorCard(error, resolveTheme('dark'));
    const heightMatch = /height="(\d+)"/.exec(svg);
    expect(heightMatch).not.toBeNull();
    expect(Number(heightMatch?.[1])).toBeGreaterThan(150);
    // brand + title + three detail lines (the message is capped at three lines)
    expect(svg.match(/<text x="102"/g)?.length).toBe(5);
  });
});

describe('escapeXml', () => {
  it('escapes all XML-sensitive characters', () => {
    expect(escapeXml(`<&>"'`)).toBe('&lt;&amp;&gt;&quot;&apos;');
  });
});

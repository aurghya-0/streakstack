import { ensureContrast, mix } from './colors';
import { formatDateRange, formatNumber } from './date';
import type { WidgetError } from './errors';
import {
  formatBytes,
  formatPercent,
  getLanguageColor,
  truncateLanguageName,
} from './languages';
import type { CardVariant, WidgetOptions } from './options';
import { buildHeatmap } from './streak';
import type { ResolvedTheme } from './themes';
import type { ContributionDay, LanguageSummary, WidgetData } from './types';

export const WIDGET_WIDTH = 860;
export const WIDGET_HEIGHT = 344;

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const CARD_RADIUS = 20;
const LEFT_X = 30;
const DIVIDER_X = 416;
const RIGHT_X = 440;
const RIGHT_WIDTH = 390;
const RIGHT_EDGE = RIGHT_X + RIGHT_WIDTH;

const FULL_LEFT = 30;
const FULL_RIGHT = WIDGET_WIDTH - 30;
const FULL_WIDTH = FULL_RIGHT - FULL_LEFT;

const HEATMAP_TOP = 156;
const HEATMAP_WEEKS = 30;
const HEATMAP_CELL = 8;
const HEATMAP_PITCH = 11;

const LANG_LIST_TOP = 64;
const LANG_ROW_HEIGHT = 47;
const FOOTER_BASELINE = 318;

const DIGIT_WIDTH_EM: Record<string, number> = {
  '0': 0.62,
  '1': 0.5,
  '2': 0.58,
  '3': 0.58,
  '4': 0.62,
  '5': 0.58,
  '6': 0.6,
  '7': 0.55,
  '8': 0.61,
  '9': 0.6,
  ',': 0.28,
};

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function estimateNumberWidth(
  text: string,
  fontSize: number,
  letterSpacing = 0,
): number {
  let width = 0;
  for (const char of text) {
    width += (DIGIT_WIDTH_EM[char] ?? 0.58) * fontSize;
  }
  return width + letterSpacing * Math.max(0, text.length - 1);
}

function buildDefs(
  theme: ResolvedTheme,
  width: number,
  height: number,
): string {
  const glowB = round(theme.glowOpacity * 0.72);
  const dotOpacity = theme.isDark ? 0.065 : 0.045;

  return `
  <defs>
    <linearGradient id="ss-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${theme.bgFrom}"/>
      <stop offset="1" stop-color="${theme.bgTo}"/>
    </linearGradient>
    <linearGradient id="ss-accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${theme.accent}"/>
      <stop offset="1" stop-color="${theme.accent2}"/>
    </linearGradient>
    <linearGradient id="ss-sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${theme.accent}" stop-opacity="0"/>
      <stop offset="0.5" stop-color="${theme.accent2}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${theme.accent}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="ss-glow-a" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${theme.accent}" stop-opacity="${theme.glowOpacity}"/>
      <stop offset="1" stop-color="${theme.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ss-glow-b" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${theme.accent2}" stop-opacity="${glowB}"/>
      <stop offset="1" stop-color="${theme.accent2}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="ss-dots" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="1" fill="${theme.text}" fill-opacity="${dotOpacity}"/>
    </pattern>
    <clipPath id="ss-clip">
      <rect width="${width}" height="${height}" rx="${CARD_RADIUS}"/>
    </clipPath>
  </defs>`;
}

function buildBackground(
  theme: ResolvedTheme,
  width: number,
  height: number,
): string {
  return `
  <g clip-path="url(#ss-clip)">
    <rect width="${width}" height="${height}" fill="url(#ss-bg)"/>
    <rect width="${width}" height="${height}" fill="url(#ss-dots)"/>
    <circle cx="54" cy="-72" r="300" fill="url(#ss-glow-a)"/>
    <circle cx="${width - 20}" cy="${height + 30}" r="300" fill="url(#ss-glow-b)"/>
  </g>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${CARD_RADIUS - 0.5}" fill="none" stroke="${theme.border}" stroke-width="1"/>
  <rect x="26" y="0.75" width="${width - 52}" height="1.5" rx="0.75" fill="url(#ss-sheen)" opacity="0.85"/>`;
}

function renderFlameIcon(x = LEFT_X): string {
  return `<g transform="translate(${x} 27) scale(0.7)">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" fill="url(#ss-accent)"/>
    </g>`;
}

function renderCodeIcon(x = RIGHT_X): string {
  return `<g transform="translate(${x} 27) scale(0.7)" fill="none" stroke="url(#ss-accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="16 18 22 12 16 6"/>
      <polyline points="8 6 2 12 8 18"/>
    </g>`;
}

function renderPanelHeader(
  icon: 'flame' | 'code',
  label: string,
  x: number,
  theme: ResolvedTheme,
): string {
  const iconSvg = icon === 'flame' ? renderFlameIcon(x) : renderCodeIcon(x);
  return `${iconSvg}
    <text x="${x + 24}" y="42" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.muted}">${escapeXml(label)}</text>`;
}

interface HeatmapLayout {
  x: number;
  y: number;
  weeks: number;
  cell: number;
  colPitch: number;
  rowPitch: number;
}

function renderHeatmap(
  days: ContributionDay[],
  theme: ResolvedTheme,
  layout: HeatmapLayout,
): string {
  const heat = buildHeatmap(days, layout.weeks);
  return heat.cells
    .map((cell) => {
      const x = round(layout.x + cell.col * layout.colPitch);
      const y = round(layout.y + cell.row * layout.rowPitch);
      return `<rect x="${x}" y="${y}" width="${layout.cell}" height="${layout.cell}" rx="2" fill="${theme.heat[cell.level]}"/>`;
    })
    .join('');
}

function renderStreakPanel(data: WidgetData, theme: ResolvedTheme): string {
  const { streak } = data;
  const numberText = formatNumber(streak.currentStreak);
  const numberWidth = estimateNumberWidth(numberText, 66, -1);
  const labelX = round(LEFT_X + numberWidth + 13);
  const currentSubline =
    streak.currentStreak > 0
      ? formatDateRange(streak.currentStart, streak.currentEnd)
      : 'No active streak right now';

  const heatCells = renderHeatmap(data.days, theme, {
    x: LEFT_X,
    y: HEATMAP_TOP,
    weeks: HEATMAP_WEEKS,
    cell: HEATMAP_CELL,
    colPitch: HEATMAP_PITCH,
    rowPitch: HEATMAP_PITCH,
  });

  const longestValue = `${formatNumber(streak.longestStreak)} ${
    streak.longestStreak === 1 ? 'day' : 'days'
  }`;
  const longestSubline =
    streak.longestStreak > 0
      ? formatDateRange(streak.longestStart, streak.longestEnd)
      : 'No contributions yet';

  return `
  <g>
    ${renderFlameIcon()}
    <text x="54" y="42" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.muted}">CODING STREAK</text>

    <text x="${LEFT_X}" y="111" font-size="66" font-weight="800" letter-spacing="-1" fill="url(#ss-accent)">${escapeXml(numberText)}</text>
    <text x="${labelX}" y="109" font-size="16.5" font-weight="600" fill="${theme.text}">day streak</text>
    <text x="${LEFT_X}" y="135" font-size="12.5" fill="${theme.muted}">${escapeXml(currentSubline)}</text>

    <g>${heatCells}</g>

    <line x1="${LEFT_X}" y1="250" x2="394" y2="250" stroke="${theme.border}" stroke-width="1"/>

    <text x="${LEFT_X}" y="271" font-size="10" font-weight="700" letter-spacing="1.2" fill="${theme.muted}">LONGEST STREAK</text>
    <text x="${LEFT_X}" y="293" font-size="18" font-weight="700" fill="${theme.text}">${escapeXml(longestValue)}</text>
    <text x="${LEFT_X}" y="310" font-size="11" fill="${theme.muted}">${escapeXml(longestSubline)}</text>

    <text x="216" y="271" font-size="10" font-weight="700" letter-spacing="1.2" fill="${theme.muted}">TOTAL CONTRIBUTIONS</text>
    <text x="216" y="293" font-size="18" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(streak.totalContributions))}</text>
    <text x="216" y="310" font-size="11" fill="${theme.muted}">in the last year</text>
  </g>`;
}

function footerText(summary: LanguageSummary): string {
  const count = summary.reposScanned;
  if (count <= 0) return 'By code bytes across public repositories';
  const noun = count === 1 ? 'public repo' : 'public repos';
  if (summary.partial) return `Sampled from ${count} recent ${noun}`;
  return `By code bytes across ${count} ${noun}`;
}

function renderLanguagesPanel(
  summary: LanguageSummary,
  langsCount: number,
  theme: ResolvedTheme,
): string {
  const visible = summary.languages.slice(0, langsCount);
  let content = '';

  if (visible.length === 0) {
    content = `
    <rect x="${RIGHT_X}" y="72" width="${RIGHT_WIDTH}" height="180" rx="16" fill="${theme.heat[0]}" fill-opacity="0.55" stroke="${theme.border}" stroke-dasharray="5 6"/>
    <text x="${RIGHT_X + RIGHT_WIDTH / 2}" y="154" text-anchor="middle" font-size="14" font-weight="600" fill="${theme.text}">No public language data yet</text>
    <text x="${RIGHT_X + RIGHT_WIDTH / 2}" y="176" text-anchor="middle" font-size="12" fill="${theme.muted}">Push some code to a public repo and check back soon.</text>`;
  } else {
    const rows = visible
      .map((language, index) => {
        const top = LANG_LIST_TOP + index * LANG_ROW_HEIGHT;
        const rawColor = language.color ?? getLanguageColor(language.name);
        const color = ensureContrast(rawColor, theme.bgTo, 3);
        const name = escapeXml(truncateLanguageName(language.name));
        const percent = escapeXml(formatPercent(language.percent));
        const barWidth = round(
          Math.max(4, Math.min(RIGHT_WIDTH, (RIGHT_WIDTH * language.percent) / 100)),
        );
        const barRadius = Math.min(3.5, barWidth / 2);

        return `
      <circle cx="${RIGHT_X + 6}" cy="${top + 12}" r="4.5" fill="${color}"/>
      <text x="${RIGHT_X + 20}" y="${top + 17}" font-size="14.5" font-weight="600" fill="${theme.text}">${name}</text>
      <text x="${RIGHT_EDGE}" y="${top + 17}" text-anchor="end" font-size="13.5" font-weight="600" fill="${theme.text}">${percent}</text>
      <rect x="${RIGHT_X}" y="${top + 26}" width="${RIGHT_WIDTH}" height="7" rx="3.5" fill="${theme.heat[0]}"/>
      <rect x="${RIGHT_X}" y="${top + 26}" width="${barWidth}" height="7" rx="${barRadius}" fill="${color}"/>`;
      })
      .join('');

    content = `
    <g>${rows}
    </g>
    <circle cx="${RIGHT_X + 4}" cy="${FOOTER_BASELINE - 3.5}" r="2.5" fill="url(#ss-accent)"/>
    <text x="${RIGHT_X + 12}" y="${FOOTER_BASELINE}" font-size="11.5" fill="${theme.muted}">${escapeXml(footerText(summary))}</text>`;
  }

  return `
  <g>
    ${renderCodeIcon()}
    <text x="464" y="42" font-size="11" font-weight="700" letter-spacing="1.6" fill="${theme.muted}">MOST USED LANGUAGES</text>
    ${content}
  </g>`;
}

function renderStatTile(
  x: number,
  label: string,
  value: string,
  subline: string,
  theme: ResolvedTheme,
): string {
  return `
    <text x="${x}" y="176" font-size="10" font-weight="700" letter-spacing="1.2" fill="${theme.muted}">${escapeXml(label)}</text>
    <text x="${x}" y="199" font-size="18" font-weight="700" fill="${theme.text}">${escapeXml(value)}</text>
    <text x="${x}" y="216" font-size="11" fill="${theme.muted}">${escapeXml(subline)}</text>`;
}

function renderHeatLegend(x: number, y: number, theme: ResolvedTheme): string {
  const swatches = theme.heat
    .map(
      (color, index) =>
        `<rect x="${x + 32 + index * 14}" y="${y}" width="9" height="9" rx="2" fill="${color}"/>`,
    )
    .join('');
  return `
    <text x="${x}" y="${y + 8}" font-size="10" fill="${theme.muted}">Less</text>
    ${swatches}
    <text x="${x + 32 + theme.heat.length * 14 + 2}" y="${y + 8}" font-size="10" fill="${theme.muted}">More</text>`;
}

interface DonutSegment {
  percent: number;
  color: string;
}

function renderDonut(
  segments: DonutSegment[],
  cx: number,
  cy: number,
  radius: number,
  strokeWidth: number,
  trackColor: string,
): string {
  const circumference = 2 * Math.PI * radius;
  const gap = segments.length > 1 ? 2.5 : 0;
  let offset = 0;

  const arcs = segments
    .map((segment) => {
      const length = Math.max(0, (segment.percent / 100) * circumference);
      if (length <= 0) return '';
      const visible = Math.max(0.5, length - gap);
      const arc = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${segment.color}" stroke-width="${strokeWidth}" stroke-dasharray="${round(visible)} ${round(circumference - visible)}" stroke-dashoffset="${round(-offset)}"/>`;
      offset += length;
      return arc;
    })
    .join('');

  return `
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${trackColor}" stroke-width="${strokeWidth}"/>
    <g transform="rotate(-90 ${cx} ${cy})">${arcs}</g>`;
}

function renderStreakCard(data: WidgetData, theme: ResolvedTheme): string {
  const { streak } = data;
  const numberText = formatNumber(streak.currentStreak);
  const numberWidth = estimateNumberWidth(numberText, 64, -1);
  const labelX = round(FULL_LEFT + numberWidth + 13);
  const currentSubline =
    streak.currentStreak > 0
      ? formatDateRange(streak.currentStart, streak.currentEnd)
      : 'No active streak right now';

  const longestValue = `${formatNumber(streak.longestStreak)} ${
    streak.longestStreak === 1 ? 'day' : 'days'
  }`;
  const longestSubline =
    streak.longestStreak > 0
      ? formatDateRange(streak.longestStart, streak.longestEnd)
      : 'No contributions yet';
  const averageSubline =
    streak.activeDays > 0
      ? `≈ ${streak.averagePerDay.toFixed(1)} per active day`
      : 'No contributions yet';
  const bestValue = formatNumber(streak.bestDay?.count ?? 0);
  const bestSubline = streak.bestDay
    ? formatDateRange(streak.bestDay.date, streak.bestDay.date)
    : 'No contributions yet';

  const heatCell = 10;
  const heatWeeks = 52;
  const heatColPitch = (FULL_WIDTH - heatCell) / heatWeeks;

  return `
  <g>
    ${renderPanelHeader('flame', 'CODING STREAK', FULL_LEFT, theme)}

    <text x="${FULL_LEFT}" y="112" font-size="64" font-weight="800" letter-spacing="-1" fill="url(#ss-accent)">${escapeXml(numberText)}</text>
    <text x="${labelX}" y="110" font-size="16.5" font-weight="600" fill="${theme.text}">day streak</text>
    <text x="${FULL_LEFT}" y="136" font-size="12.5" fill="${theme.muted}">${escapeXml(currentSubline)}</text>
    <text x="${FULL_RIGHT}" y="136" text-anchor="end" font-size="11" fill="${theme.muted}">52-WEEK OVERVIEW</text>

    <line x1="${FULL_LEFT}" y1="154" x2="${FULL_RIGHT}" y2="154" stroke="${theme.border}" stroke-width="1"/>

    ${renderStatTile(FULL_LEFT, 'LONGEST STREAK', longestValue, longestSubline, theme)}
    ${renderStatTile(FULL_LEFT + 200, 'TOTAL CONTRIBUTIONS', formatNumber(streak.totalContributions), 'in the last year', theme)}
    ${renderStatTile(FULL_LEFT + 400, 'ACTIVE DAYS', formatNumber(streak.activeDays), averageSubline, theme)}
    ${renderStatTile(FULL_LEFT + 600, 'BEST DAY', bestValue, bestSubline, theme)}

    <g>${renderHeatmap(data.days, theme, { x: FULL_LEFT, y: 236, weeks: heatWeeks, cell: heatCell, colPitch: heatColPitch, rowPitch: 13 })}</g>
    ${renderHeatLegend(FULL_RIGHT - 134, 330, theme)}
  </g>`;
}

function renderLanguagesCard(
  summary: LanguageSummary,
  langsCount: number,
  theme: ResolvedTheme,
): string {
  const visible = summary.languages.slice(0, langsCount);
  const header = renderPanelHeader('code', 'MOST USED LANGUAGES', FULL_LEFT, theme);

  if (visible.length === 0) {
    return `
  <g>
    ${header}
    <rect x="${FULL_LEFT}" y="72" width="${FULL_WIDTH}" height="200" rx="16" fill="${theme.heat[0]}" fill-opacity="0.55" stroke="${theme.border}" stroke-dasharray="5 6"/>
    <text x="${WIDGET_WIDTH / 2}" y="162" text-anchor="middle" font-size="15" font-weight="600" fill="${theme.text}">No public language data yet</text>
    <text x="${WIDGET_WIDTH / 2}" y="186" text-anchor="middle" font-size="12.5" fill="${theme.muted}">Push some code to a public repo and check back soon.</text>
  </g>`;
  }

  const donutCx = 176;
  const donutCy = 196;
  const donutRadius = 84;
  const donutStroke = 24;
  const top = visible[0];

  const segments: DonutSegment[] = visible.map((language) => ({
    percent: language.percent,
    color: ensureContrast(
      language.color ?? getLanguageColor(language.name),
      theme.bgTo,
      3,
    ),
  }));
  const shownPercent = visible.reduce(
    (sum, language) => sum + language.percent,
    0,
  );
  const otherPercent = Math.max(0, 100 - shownPercent);
  if (otherPercent > 0.05) {
    segments.push({
      percent: otherPercent,
      color: mix(theme.muted, theme.bgTo, 0.35),
    });
  }

  const listX = 330;
  const listWidth = FULL_RIGHT - listX;
  const rows = visible
    .map((language, index) => {
      const rowTop = 68 + index * 44;
      const color = ensureContrast(
        language.color ?? getLanguageColor(language.name),
        theme.bgTo,
        3,
      );
      const name = escapeXml(truncateLanguageName(language.name, 28));
      const percent = escapeXml(formatPercent(language.percent));
      const barWidth = round(
        Math.max(4, Math.min(listWidth, (listWidth * language.percent) / 100)),
      );

      return `
      <circle cx="${listX + 5}" cy="${rowTop + 10}" r="4.5" fill="${color}"/>
      <text x="${listX + 19}" y="${rowTop + 15}" font-size="14.5" font-weight="600" fill="${theme.text}">${name}</text>
      <text x="${FULL_RIGHT}" y="${rowTop + 15}" text-anchor="end" font-size="13.5" font-weight="600" fill="${theme.text}">${percent}</text>
      <rect x="${listX}" y="${rowTop + 25}" width="${listWidth}" height="7" rx="3.5" fill="${theme.heat[0]}"/>
      <rect x="${listX}" y="${rowTop + 25}" width="${barWidth}" height="7" rx="${Math.min(3.5, barWidth / 2)}" fill="${color}"/>`;
    })
    .join('');

  const languageCount = summary.languages.length;
  const summaryLabel = `${languageCount} ${
    languageCount === 1 ? 'language' : 'languages'
  } · ${formatBytes(summary.totalBytes)} tracked`;

  return `
  <g>
    ${header}
    ${renderDonut(segments, donutCx, donutCy, donutRadius, donutStroke, theme.heat[0])}
    <text x="${donutCx}" y="${donutCy - 4}" text-anchor="middle" font-size="31" font-weight="800" letter-spacing="-0.5" fill="url(#ss-accent)">${escapeXml(formatPercent(top.percent))}</text>
    <text x="${donutCx}" y="${donutCy + 19}" text-anchor="middle" font-size="13" font-weight="600" fill="${theme.text}">${escapeXml(truncateLanguageName(top.name, 18))}</text>
    <text x="${donutCx}" y="${donutCy + 36}" text-anchor="middle" font-size="10" fill="${theme.muted}">of tracked bytes</text>

    <g>${rows}</g>

    <line x1="${FULL_LEFT}" y1="300" x2="${FULL_RIGHT}" y2="300" stroke="${theme.border}" stroke-width="1"/>

    <text x="${FULL_LEFT}" y="318" font-size="11.5" fill="${theme.muted}">${escapeXml(summaryLabel)}</text>
    <text x="${FULL_RIGHT}" y="318" text-anchor="end" font-size="11.5" fill="${theme.muted}">${escapeXml(footerText(summary))}</text>
  </g>`;
}

function buildDescription(
  data: WidgetData,
  langsCount: number,
  variant: CardVariant,
): string {
  const { streak, languages } = data;
  const parts: string[] = [];

  if (variant !== 'languages') {
    const current = streak.currentStreak;
    const currentRange =
      current > 0
        ? ` (${formatDateRange(streak.currentStart, streak.currentEnd)})`
        : '';
    parts.push(
      `Current streak: ${current} ${current === 1 ? 'day' : 'days'}${currentRange}.`,
    );
    parts.push(
      `Longest streak: ${streak.longestStreak} ${
        streak.longestStreak === 1 ? 'day' : 'days'
      }.`,
    );
    parts.push(
      `${formatNumber(streak.totalContributions)} contributions in the last year.`,
    );
    parts.push(`${streak.activeDays} active days.`);
  }

  if (variant !== 'streak') {
    const top = languages.languages.slice(0, langsCount);
    if (top.length > 0) {
      parts.push(
        `Top languages: ${top
          .map((language) => `${language.name} ${formatPercent(language.percent)}`)
          .join(', ')}.`,
      );
    } else {
      parts.push('No public language data yet.');
    }
  }

  return parts.join(' ');
}

export function renderWidget(data: WidgetData, options: WidgetOptions): string {
  const { theme, variant } = options;
  const title =
    variant === 'streak'
      ? `Coding streak for @${data.username}`
      : variant === 'languages'
        ? `Most used languages for @${data.username}`
        : `Coding streak and most used languages for @${data.username}`;
  const description = buildDescription(data, options.langsCount, variant);
  const divider =
    variant === 'combined'
      ? `<line x1="${DIVIDER_X}" y1="32" x2="${DIVIDER_X}" y2="${WIDGET_HEIGHT - 32}" stroke="${theme.border}" stroke-width="1"/>`
      : '';
  const content =
    variant === 'streak'
      ? renderStreakCard(data, theme)
      : variant === 'languages'
        ? renderLanguagesCard(data.languages, options.langsCount, theme)
        : `${renderStreakPanel(data, theme)}
  ${renderLanguagesPanel(data.languages, options.langsCount, theme)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDGET_WIDTH}" height="${WIDGET_HEIGHT}" viewBox="0 0 ${WIDGET_WIDTH} ${WIDGET_HEIGHT}" role="img" aria-labelledby="ss-title ss-desc" font-family="${FONT_SANS}">
  <title id="ss-title">${escapeXml(title)}</title>
  <desc id="ss-desc">${escapeXml(description)}</desc>${buildDefs(theme, WIDGET_WIDTH, WIDGET_HEIGHT)}
  ${buildBackground(theme, WIDGET_WIDTH, WIDGET_HEIGHT)}
  ${divider}
  ${content}
</svg>`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';

  const pushLine = () => {
    if (line) lines.push(line);
    line = '';
  };

  for (const word of words) {
    if (word.length > maxChars) {
      pushLine();
      let rest = word;
      while (rest.length > maxChars) {
        lines.push(rest.slice(0, maxChars));
        rest = rest.slice(maxChars);
      }
      line = rest;
      continue;
    }
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars) {
      pushLine();
      line = word;
    } else {
      line = candidate;
    }
  }
  pushLine();

  return lines.length > 0 ? lines : [''];
}

export function renderErrorCard(error: WidgetError, theme: ResolvedTheme): string {
  const width = WIDGET_WIDTH;
  const lines = wrapText(error.message, 92).slice(0, 3);
  const height = Math.max(150, 132 + (lines.length - 1) * 20);
  const detailLines = lines
    .map(
      (line, index) =>
        `<text x="102" y="${98 + index * 20}" font-size="13.5" fill="${theme.muted}">${escapeXml(line)}</text>`,
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="ss-err-title ss-err-desc" font-family="${FONT_SANS}">
  <title id="ss-err-title">StreakStack error: ${escapeXml(error.message)}</title>
  <desc id="ss-err-desc">The widget could not be generated.</desc>${buildDefs(theme, width, height)}
  ${buildBackground(theme, width, height)}
  <circle cx="62" cy="72" r="23" fill="${theme.accent}" fill-opacity="0.14" stroke="${theme.accent}" stroke-opacity="0.45" stroke-width="1"/>
  <line x1="62" y1="61" x2="62" y2="74" stroke="${theme.accent}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="62" cy="82" r="1.9" fill="${theme.accent}"/>
  <text x="102" y="44" font-size="10" font-weight="700" letter-spacing="1.6" fill="url(#ss-accent)">STREAKSTACK</text>
  <text x="102" y="73" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(errorTitle(error))}</text>
  <g>
    ${detailLines}
  </g>
  <text x="${width - 30}" y="${height - 22}" text-anchor="end" font-family="${FONT_MONO}" font-size="44" font-weight="700" fill="${theme.accent}" fill-opacity="0.09">&lt;/&gt;</text>
</svg>`;
}

function errorTitle(error: WidgetError): string {
  switch (error.code) {
    case 'missing-username':
      return 'Add a GitHub username';
    case 'invalid-username':
      return 'That username does not look right';
    case 'invalid-option':
      return 'Invalid widget option';
    case 'user-not-found':
      return 'GitHub user not found';
    case 'rate-limited':
      return 'GitHub rate limit reached';
    case 'upstream-error':
      return 'GitHub did not respond as expected';
    case 'internal-error':
    default:
      return 'Something went wrong';
  }
}

import { normalizeHex } from './colors';
import { WidgetError } from './errors';
import {
  isThemeName,
  resolveTheme,
  THEME_NAMES,
  type ResolvedTheme,
  type ThemeName,
  type ThemeOverrides,
} from './themes';
import { isValidUsername, normalizeUsernameInput } from './username';

export const DEFAULT_THEME: ThemeName = 'dark';
export const DEFAULT_LANGS_COUNT = 5;
export const MIN_LANGS_COUNT = 1;
export const MAX_LANGS_COUNT = 5;

export const CARD_VARIANTS = ['combined', 'streak', 'languages'] as const;
export type CardVariant = (typeof CARD_VARIANTS)[number];
export const DEFAULT_VARIANT: CardVariant = 'combined';

export interface WidgetOptions {
  username: string;
  themeName: ThemeName;
  theme: ResolvedTheme;
  langsCount: number;
  variant: CardVariant;
}

const COLOR_PARAMS = ['bg', 'border', 'text', 'muted', 'accent'] as const;
type ColorParam = (typeof COLOR_PARAMS)[number];

function parseThemeName(raw: string | null): ThemeName {
  const value = raw?.trim().toLowerCase() ?? '';
  if (!value) return DEFAULT_THEME;
  if (!isThemeName(value)) {
    throw new WidgetError(
      'invalid-option',
      `Unknown theme "${raw?.trim()}". Available themes: ${THEME_NAMES.join(', ')}.`,
    );
  }
  return value;
}

function parseVariant(raw: string | null): CardVariant {
  const value = raw?.trim().toLowerCase() ?? '';
  if (!value) return DEFAULT_VARIANT;
  if (!(CARD_VARIANTS as readonly string[]).includes(value)) {
    throw new WidgetError(
      'invalid-option',
      `Unknown variant "${raw?.trim()}". Available variants: ${CARD_VARIANTS.join(', ')}.`,
    );
  }
  return value as CardVariant;
}

export function parseWidgetOptions(params: URLSearchParams): WidgetOptions {
  const rawUsername = params.get('username');
  const username = normalizeUsernameInput(rawUsername ?? '');

  if (!username) {
    throw new WidgetError(
      'missing-username',
      'Add a GitHub username to the URL, for example ?username=octocat.',
    );
  }
  if (!isValidUsername(username)) {
    throw new WidgetError(
      'invalid-username',
      'GitHub usernames use letters, numbers, and single hyphens, with a maximum of 39 characters.',
    );
  }

  const themeName = parseThemeName(params.get('theme'));
  const variant = parseVariant(params.get('variant'));

  const rawCount = params.get('langs_count')?.trim();
  let langsCount = DEFAULT_LANGS_COUNT;
  if (rawCount) {
    if (!/^\d+$/.test(rawCount)) {
      throw new WidgetError(
        'invalid-option',
        `langs_count must be a whole number between ${MIN_LANGS_COUNT} and ${MAX_LANGS_COUNT}.`,
      );
    }
    langsCount = Number(rawCount);
    if (langsCount < MIN_LANGS_COUNT || langsCount > MAX_LANGS_COUNT) {
      throw new WidgetError(
        'invalid-option',
        `langs_count must be between ${MIN_LANGS_COUNT} and ${MAX_LANGS_COUNT}.`,
      );
    }
  }

  const overrides: ThemeOverrides = {};
  for (const param of COLOR_PARAMS) {
    const raw = params.get(param)?.trim();
    if (!raw) continue;
    const normalized = normalizeHex(raw);
    if (!normalized) {
      throw new WidgetError(
        'invalid-option',
        `The "${param}" color must be a 3- or 6-digit hex color, for example #fb923c.`,
      );
    }
    overrides[param as ColorParam] = normalized;
  }

  const theme = resolveTheme(themeName, overrides);

  return {
    username,
    themeName,
    theme,
    langsCount,
    variant,
  };
}

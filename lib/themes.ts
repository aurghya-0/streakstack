import { mix, normalizeHex, relativeLuminance } from './colors';

export interface ThemePreset {
  label: string;
  bgFrom: string;
  bgTo: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  isDark: boolean;
}

export const THEMES = {
  dark: {
    label: 'Dark',
    bgFrom: '#0b1018',
    bgTo: '#0d1117',
    border: '#242c3a',
    text: '#e6edf3',
    muted: '#8b949e',
    accent: '#fb923c',
    accent2: '#fbbf24',
    isDark: true,
  },
  github: {
    label: 'GitHub',
    bgFrom: '#0d1117',
    bgTo: '#010409',
    border: '#30363d',
    text: '#f0f6fc',
    muted: '#8b949e',
    accent: '#3fb950',
    accent2: '#56d364',
    isDark: true,
  },
  tokyonight: {
    label: 'Tokyo Night',
    bgFrom: '#1a1b26',
    bgTo: '#16161e',
    border: '#2f334d',
    text: '#c0caf5',
    muted: '#787c99',
    accent: '#7aa2f7',
    accent2: '#bb9af7',
    isDark: true,
  },
  dracula: {
    label: 'Dracula',
    bgFrom: '#282a36',
    bgTo: '#21222c',
    border: '#44475a',
    text: '#f8f8f2',
    muted: '#9aa0bf',
    accent: '#bd93f9',
    accent2: '#ff79c6',
    isDark: true,
  },
  radical: {
    label: 'Radical',
    bgFrom: '#181425',
    bgTo: '#141321',
    border: '#3b3359',
    text: '#feffff',
    muted: '#a99fd1',
    accent: '#fe428e',
    accent2: '#f8d847',
    isDark: true,
  },
  gruvbox: {
    label: 'Gruvbox',
    bgFrom: '#282828',
    bgTo: '#1d2021',
    border: '#504945',
    text: '#ebdbb2',
    muted: '#a89984',
    accent: '#fabd2f',
    accent2: '#fe8019',
    isDark: true,
  },
  nord: {
    label: 'Nord',
    bgFrom: '#2e3440',
    bgTo: '#272c36',
    border: '#4c566a',
    text: '#eceff4',
    muted: '#a9b4c6',
    accent: '#88c0d0',
    accent2: '#81a1c1',
    isDark: true,
  },
  light: {
    label: 'Light',
    bgFrom: '#ffffff',
    bgTo: '#f6f8fa',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#59636e',
    accent: '#ea580c',
    accent2: '#d97706',
    isDark: false,
  },
} as const satisfies Record<string, ThemePreset>;

export type ThemeName = keyof typeof THEMES;

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export interface ThemeOverrides {
  bg?: string;
  border?: string;
  text?: string;
  muted?: string;
  accent?: string;
}

export interface ResolvedTheme extends ThemePreset {
  name: ThemeName;
  heat: [string, string, string, string, string];
  glowOpacity: number;
}

/**
 * Applies optional color overrides to a theme preset and derives the heatmap
 * scale and glow opacity from the final palette.
 */
export function resolveTheme(
  name: ThemeName,
  overrides: ThemeOverrides = {},
): ResolvedTheme {
  const base = THEMES[name];

  let bgFrom = normalizeHex(base.bgFrom) ?? base.bgFrom;
  let bgTo = normalizeHex(base.bgTo) ?? base.bgTo;
  let border = normalizeHex(base.border) ?? base.border;
  let text = normalizeHex(base.text) ?? base.text;
  let muted = normalizeHex(base.muted) ?? base.muted;
  let accent = normalizeHex(base.accent) ?? base.accent;
  let accent2 = normalizeHex(base.accent2) ?? base.accent2;

  const customBg = normalizeHex(overrides.bg ?? '');
  const customBorder = normalizeHex(overrides.border ?? '');
  const customText = normalizeHex(overrides.text ?? '');
  const customMuted = normalizeHex(overrides.muted ?? '');
  const customAccent = normalizeHex(overrides.accent ?? '');

  if (customBg) {
    bgFrom = customBg;
    bgTo = customBg;
  }
  if (customText) text = customText;
  if (customMuted) muted = customMuted;
  if (customAccent) {
    accent = customAccent;
    accent2 = mix(accent, text, 0.24);
  }

  const isDark = customBg ? relativeLuminance(bgTo) < 0.4 : base.isDark;

  if (customBorder) {
    border = customBorder;
  } else if (customBg) {
    border = mix(bgTo, text, 0.16);
  }

  const heat: [string, string, string, string, string] = [
    mix(bgTo, text, isDark ? 0.09 : 0.06),
    mix(bgTo, accent, 0.28),
    mix(bgTo, accent, 0.5),
    mix(bgTo, accent, 0.75),
    accent,
  ];

  return {
    name,
    label: base.label,
    bgFrom,
    bgTo,
    border,
    text,
    muted,
    accent,
    accent2,
    isDark,
    heat,
    glowOpacity: isDark ? 0.22 : 0.1,
  };
}

/** Serializable theme data for the browser configurator. */
export const THEME_OPTIONS = THEME_NAMES.map((name) => {
  const theme = THEMES[name];
  return {
    name,
    label: theme.label,
    bgFrom: theme.bgFrom,
    bgTo: theme.bgTo,
    accent: theme.accent,
    accent2: theme.accent2,
    text: theme.text,
    isDark: theme.isDark,
  };
});

export function isThemeName(value: string): value is ThemeName {
  return Object.prototype.hasOwnProperty.call(THEMES, value);
}

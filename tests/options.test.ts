import { describe, expect, it } from 'vitest';
import { isWidgetError } from '../lib/errors';
import {
  DEFAULT_LANGS_COUNT,
  DEFAULT_VARIANT,
  parseWidgetOptions,
} from '../lib/options';
import { resolveTheme, THEMES, THEME_NAMES } from '../lib/themes';

function parse(query: string) {
  return parseWidgetOptions(new URLSearchParams(query));
}

function expectError(query: string, code: string, message?: RegExp) {
  try {
    parse(query);
    throw new Error('Expected parseWidgetOptions to throw');
  } catch (error) {
    expect(isWidgetError(error)).toBe(true);
    if (isWidgetError(error)) {
      expect(error.code).toBe(code);
      if (message) expect(error.message).toMatch(message);
    }
  }
}

describe('parseWidgetOptions', () => {
  it('applies sensible defaults and strips a leading @', () => {
    const options = parse('username=@Octocat');
    expect(options.username).toBe('Octocat');
    expect(options.themeName).toBe('dark');
    expect(options.langsCount).toBe(DEFAULT_LANGS_COUNT);
    expect(options.variant).toBe(DEFAULT_VARIANT);
    expect(options.theme.accent).toBe(THEMES.dark.accent);
  });

  it('reports a missing or invalid username', () => {
    expectError('', 'missing-username');
    expectError('username=%20%20', 'missing-username');
    expectError('username=bad--name', 'invalid-username');
    expectError('username=-octocat', 'invalid-username');
    expectError('username=octocat-', 'invalid-username');
    expectError('username=octocat!', 'invalid-username');
    expectError(`username=${'a'.repeat(40)}`, 'invalid-username');
  });

  it('accepts valid usernames up to 39 characters', () => {
    expect(parse(`username=${'a'.repeat(39)}`).username).toHaveLength(39);
    expect(parse('username=a-b-c-1').username).toBe('a-b-c-1');
  });

  it('validates the theme', () => {
    expect(parse('username=octocat&theme=TokyoNight').themeName).toBe(
      'tokyonight',
    );
    expectError('username=octocat&theme=neon', 'invalid-option', /Unknown theme/);
  });

  it('validates langs_count', () => {
    expect(parse('username=octocat&langs_count=1').langsCount).toBe(1);
    expect(parse('username=octocat&langs_count=5').langsCount).toBe(5);
    expectError('username=octocat&langs_count=0', 'invalid-option');
    expectError('username=octocat&langs_count=6', 'invalid-option');
    expectError('username=octocat&langs_count=3.5', 'invalid-option');
    expectError('username=octocat&langs_count=three', 'invalid-option');
  });

  it('validates the card variant', () => {
    expect(parse('username=octocat').variant).toBe('combined');
    expect(parse('username=octocat&variant=streak').variant).toBe('streak');
    expect(parse('username=octocat&variant=Languages').variant).toBe(
      'languages',
    );
    expectError('username=octocat&variant=pie', 'invalid-option', /variant/);
  });

  it('normalizes custom colors and rejects invalid ones', () => {
    const options = parse(
      'username=octocat&theme=dark&accent=ABC&bg=101820&text=fff&border=%23123&muted=999999',
    );
    expect(options.theme.accent).toBe('#aabbcc');
    expect(options.theme.bgFrom).toBe('#101820');
    expect(options.theme.bgTo).toBe('#101820');
    expect(options.theme.text).toBe('#ffffff');
    expect(options.theme.border).toBe('#112233');
    expect(options.theme.muted).toBe('#999999');
    expectError('username=octocat&accent=orange', 'invalid-option', /accent/);
    expectError('username=octocat&bg=%2312345', 'invalid-option', /bg/);
  });
});

describe('resolveTheme', () => {
  it('exposes every preset with a label and complete palette', () => {
    for (const name of THEME_NAMES) {
      const theme = resolveTheme(name);
      expect(theme.label.length).toBeGreaterThan(0);
      expect(theme.heat).toHaveLength(5);
      expect(theme.accent).toMatch(/^#[0-9a-f]{6}$/);
      expect(theme.bgTo).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('derives accent gradients and heat scales from a custom accent', () => {
    const base = resolveTheme('dark');
    const custom = resolveTheme('dark', { accent: '#ff0000' });

    expect(custom.accent).toBe('#ff0000');
    expect(custom.accent2).not.toBe(base.accent2);
    expect(custom.heat[4]).toBe('#ff0000');
    expect(custom.heat[0]).toBe(base.heat[0]);
  });

  it('recomputes background-dependent colors and dark mode for a custom background', () => {
    const dark = resolveTheme('dark', { bg: '#ffffff' });
    expect(dark.isDark).toBe(false);
    expect(dark.bgTo).toBe('#ffffff');
    expect(dark.glowOpacity).toBe(0.1);
    expect(dark.border).not.toBe(THEMES.dark.border);

    const light = resolveTheme('light', { bg: '#0a0a0a' });
    expect(light.isDark).toBe(true);
    expect(light.glowOpacity).toBe(0.22);
  });
});

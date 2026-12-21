import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  ensureContrast,
  hexToRgba,
  mix,
  normalizeHex,
  relativeLuminance,
} from '../lib/colors';

describe('color helpers', () => {
  it('normalizes 3- and 6-digit hex colors', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('fb923c')).toBe('#fb923c');
    expect(normalizeHex(' #FB923C ')).toBe('#fb923c');
    expect(normalizeHex('#12')).toBeNull();
    expect(normalizeHex('orange')).toBeNull();
    expect(normalizeHex('#12345g')).toBeNull();
  });

  it('mixes colors in both directions', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#ffffff', '#000000', 0)).toBe('#ffffff');
    expect(mix('#ffffff', '#000000', 1)).toBe('#000000');
  });

  it('computes luminance and contrast', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });

  it('raises low-contrast colors until they are legible', () => {
    const darkAdjusted = ensureContrast('#555555', '#0d1117', 3);
    expect(contrastRatio(darkAdjusted, '#0d1117')).toBeGreaterThanOrEqual(3);

    const lightAdjusted = ensureContrast('#f1e05a', '#ffffff', 3);
    expect(contrastRatio(lightAdjusted, '#ffffff')).toBeGreaterThanOrEqual(3);

    expect(ensureContrast('#3178c6', '#0d1117', 3)).toBe('#3178c6');
  });

  it('formats rgba strings', () => {
    expect(hexToRgba('#fb923c', 0.5)).toBe('rgba(251, 146, 60, 0.5)');
  });
});

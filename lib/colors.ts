function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHex(hex: string): [number, number, number] | null {
  const value = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return [
      parseInt(value[0] + value[0], 16),
      parseInt(value[1] + value[1], 16),
      parseInt(value[2] + value[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    ];
  }
  return null;
}

function channelToHex(value: number): string {
  return clampChannel(value).toString(16).padStart(2, '0');
}

/** Accepts `#rgb`, `#rrggbb`, `rgb`, or `rrggbb` and returns lowercase `#rrggbb`. */
export function normalizeHex(input: string): string | null {
  const rgb = parseHex(input);
  if (!rgb) return null;
  return `#${rgb.map(channelToHex).join('')}`;
}

/** Mixes `amount` (0-1) of `b` into `a`. */
export function mix(a: string, b: string, amount: number): string {
  const rgbA = parseHex(a);
  const rgbB = parseHex(b);
  if (!rgbA || !rgbB) return normalizeHex(a) ?? '#000000';
  const t = Math.max(0, Math.min(1, amount));
  return `#${rgbA
    .map((channel, index) => channelToHex(channel + (rgbB[index] - channel) * t))
    .join('')}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return `rgba(0, 0, 0, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}

function channelLuminance(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  return (
    0.2126 * channelLuminance(rgb[0]) +
    0.7152 * channelLuminance(rgb[1]) +
    0.0722 * channelLuminance(rgb[2])
  );
}

export function contrastRatio(a: string, b: string): number {
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Nudges a color toward white or black until it has enough contrast against
 * the card background. Keeps language bars legible in every theme.
 */
export function ensureContrast(
  color: string,
  background: string,
  minimum = 3,
): string {
  const base = normalizeHex(color) ?? '#8b949e';
  if (contrastRatio(base, background) >= minimum) return base;

  const direction = relativeLuminance(background) < 0.4 ? '#ffffff' : '#000000';
  let candidate = base;
  for (let step = 1; step <= 10; step++) {
    candidate = mix(base, direction, step / 10);
    if (contrastRatio(candidate, background) >= minimum) return candidate;
  }
  return candidate;
}

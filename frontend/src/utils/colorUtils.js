const DEFAULT_HEX = '#4f46e5';

/**
 * Normalizes a #RGB or #RRGGBB hex string into a valid 6-digit hex color.
 */
export function normalizeHexColor(hexColor, fallback = DEFAULT_HEX) {
  if (typeof hexColor !== 'string') return fallback;
  const trimmed = hexColor.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const shortMatch = /^#([0-9A-Fa-f])([0-9A-Fa-f])([0-9A-Fa-f])$/.exec(trimmed);
  if (shortMatch) {
    const [, r, g, b] = shortMatch;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

/**
 * Builds subtle pill background, border, and dot styles derived from a hex color.
 */
export function getCategoryColorStyles(hexColor) {
  const hex = normalizeHexColor(hexColor, DEFAULT_HEX);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  return {
    hex,
    dotStyle: { backgroundColor: hex },
    pillStyle: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, 0.1)`,
      borderColor: `rgba(${r}, ${g}, ${b}, 0.28)`,
      color: hex,
    },
    cardAccentStyle: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, 0.12)`,
      color: hex,
    },
  };
}

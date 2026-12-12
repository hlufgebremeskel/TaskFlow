const DURATION_UNITS_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/**
 * Parses a duration string (e.g., "15m", "7d", "1h", "60s") or numeric seconds string
 * into milliseconds so JWT `expiresIn` and cookie `maxAge` stay synchronized.
 */
export function parseDurationToMs(input: string): number {
  const trimmed = input.trim();
  const match = /^(\d+)(ms|s|m|h|d)?$/i.exec(trimmed);

  if (!match) {
    throw new Error(
      `Invalid duration format "${input}". Expected formats like "15m", "7d", "1h", or "60s".`,
    );
  }

  const amount = parseInt(match[1], 10);
  const unit = (match[2] || 's').toLowerCase();
  const multiplier = DURATION_UNITS_MS[unit];

  if (!multiplier || amount <= 0) {
    throw new Error(`Invalid duration value "${input}". Must be positive.`);
  }

  return amount * multiplier;
}

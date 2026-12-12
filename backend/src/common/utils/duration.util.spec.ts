import { parseDurationToMs } from './duration.util';

describe('parseDurationToMs', () => {
  it('should parse millisecond, second, minute, hour, and day durations', () => {
    expect(parseDurationToMs('500ms')).toBe(500);
    expect(parseDurationToMs('60s')).toBe(60_000);
    expect(parseDurationToMs('15m')).toBe(900_000);
    expect(parseDurationToMs('2h')).toBe(7_200_000);
    expect(parseDurationToMs('7d')).toBe(604_800_000);
    expect(parseDurationToMs('120')).toBe(120_000);
  });

  it('should throw on invalid or non-positive durations', () => {
    expect(() => parseDurationToMs('0m')).toThrow(/Invalid duration value/);
    expect(() => parseDurationToMs('abc')).toThrow(/Invalid duration format/);
  });
});

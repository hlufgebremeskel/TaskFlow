import { BadRequestException } from '@nestjs/common';
import { TaskStatus } from '../enums/task-status.enum';

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Normalizes incoming due-date strings to UTC Date instances:
 * - Date-only inputs ("YYYY-MM-DD") are anchored to 00:00:00.000Z so calendar dates
 *   are preserved deterministically regardless of server timezone.
 * - Full ISO timestamps with offsets (e.g. "2026-12-16T22:00:00+03:00") are
 *   converted to their exact UTC instant for PostgreSQL TIMESTAMPTZ storage.
 */
export function normalizeDueDateInput(rawDate: string): Date {
  const trimmed = rawDate.trim();
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);

  if (dateOnlyMatch) {
    const [, yStr, mStr, dStr] = dateOnlyMatch;
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

    if (
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      throw new BadRequestException('Due date is not a valid calendar date');
    }
    return utcDate;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Due date must be a valid ISO 8601 date');
  }
  return parsed;
}

/**
 * Computes half-open UTC day boundaries [dayStart, nextDayStart) for a given
 * YYYY-MM-DD calendar date (defaulting to the current UTC date when omitted).
 */
export function getDayBoundariesUtc(referenceDateKey?: string): {
  dateKey: string;
  dayStart: Date;
  nextDayStart: Date;
} {
  const dateKey =
    referenceDateKey?.trim() || new Date().toISOString().slice(0, 10);
  const match = DATE_ONLY_PATTERN.exec(dateKey);

  if (!match) {
    throw new BadRequestException('clientDate must be formatted as YYYY-MM-DD');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const dayStart = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    dayStart.getUTCFullYear() !== year ||
    dayStart.getUTCMonth() !== month - 1 ||
    dayStart.getUTCDate() !== day
  ) {
    throw new BadRequestException('clientDate is not a valid calendar date');
  }

  const nextDayStart = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));

  return { dateKey, dayStart, nextDayStart };
}

export function isDueDateOverdue(
  dueDate: Date | null | undefined,
  status: TaskStatus,
  referenceDateKey?: string,
): boolean {
  if (!dueDate || status === TaskStatus.COMPLETED) {
    return false;
  }
  const { dayStart } = getDayBoundariesUtc(referenceDateKey);
  return dueDate.getTime() < dayStart.getTime();
}

export function isDueDateToday(
  dueDate: Date | null | undefined,
  status: TaskStatus,
  referenceDateKey?: string,
): boolean {
  if (!dueDate || status === TaskStatus.COMPLETED) {
    return false;
  }
  const { dayStart, nextDayStart } = getDayBoundariesUtc(referenceDateKey);
  const ts = dueDate.getTime();
  return ts >= dayStart.getTime() && ts < nextDayStart.getTime();
}

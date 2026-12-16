import { BadRequestException } from '@nestjs/common';
import { TaskStatus } from '../enums/task-status.enum';
import {
  getDayBoundariesUtc,
  isDueDateOverdue,
  isDueDateToday,
  normalizeDueDateInput,
} from './due-date.util';

describe('due-date.util', () => {
  describe('normalizeDueDateInput', () => {
    it('should normalize YYYY-MM-DD date-only strings to midnight UTC', () => {
      const result = normalizeDueDateInput('2026-12-16');
      expect(result.toISOString()).toBe('2026-12-16T00:00:00.000Z');
    });

    it('should convert timezone-offset timestamps accurately to UTC', () => {
      // 2026-12-16 01:30 in UTC+3 corresponds to 2026-12-15T22:30:00.000Z
      const result = normalizeDueDateInput('2026-12-16T01:30:00+03:00');
      expect(result.toISOString()).toBe('2026-12-15T22:30:00.000Z');
    });

    it('should reject invalid calendar dates like 2026-02-30', () => {
      expect(() => normalizeDueDateInput('2026-02-30')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('getDayBoundariesUtc', () => {
    it('should compute [dayStart, nextDayStart) across month and year rollovers', () => {
      const dec31 = getDayBoundariesUtc('2026-12-31');
      expect(dec31.dayStart.toISOString()).toBe('2026-12-31T00:00:00.000Z');
      expect(dec31.nextDayStart.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    });

    it('should reject malformed or impossible clientDate values', () => {
      expect(() => getDayBoundariesUtc('16-12-2026')).toThrow(
        BadRequestException,
      );
      expect(() => getDayBoundariesUtc('2026-02-29')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('isDueDateOverdue & isDueDateToday', () => {
    it('should classify yesterday incomplete task as overdue and not due today', () => {
      const due = normalizeDueDateInput('2026-12-15');
      expect(isDueDateOverdue(due, TaskStatus.PENDING, '2026-12-16')).toBe(
        true,
      );
      expect(isDueDateToday(due, TaskStatus.PENDING, '2026-12-16')).toBe(false);
    });

    it('should classify today incomplete task as due today and not overdue', () => {
      const due = normalizeDueDateInput('2026-12-16');
      expect(isDueDateToday(due, TaskStatus.IN_PROGRESS, '2026-12-16')).toBe(
        true,
      );
      expect(isDueDateOverdue(due, TaskStatus.IN_PROGRESS, '2026-12-16')).toBe(
        false,
      );
    });

    it('should never treat COMPLETED tasks as overdue or due today', () => {
      const pastDue = normalizeDueDateInput('2026-12-10');
      const todayDue = normalizeDueDateInput('2026-12-16');
      expect(
        isDueDateOverdue(pastDue, TaskStatus.COMPLETED, '2026-12-16'),
      ).toBe(false);
      expect(isDueDateToday(todayDue, TaskStatus.COMPLETED, '2026-12-16')).toBe(
        false,
      );
    });
  });
});

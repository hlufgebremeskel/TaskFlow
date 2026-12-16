# Date and Timezone Handling in TaskFlow

TaskFlow handles task due dates consistently across the React frontend, NestJS backend, and PostgreSQL database to prevent off-by-one calendar date bugs across timezones.

---

## 1. Storage Representation (PostgreSQL + TypeORM)

- `tasks.due_date` and `tasks.completed_at` use PostgreSQL `TIMESTAMPTZ` (`timestamp with time zone`).
- When the React `<input type="date" />` sends a date-only string (`YYYY-MM-DD`, e.g., `"2026-12-16"`), `normalizeDueDateInput()` in `backend/src/tasks/utils/due-date.util.ts` anchors it to midnight UTC (`2026-12-16T00:00:00.000Z`).
- If an API client submits a full ISO 8601 timestamp with an explicit offset (e.g., `"2026-12-16T22:00:00+03:00"`), it is converted to its exact UTC instant (`2026-12-16T19:00:00.000Z`).
- Invalid calendar dates (such as `"2026-02-30"`) are rejected with `400 Bad Request` by both DTO `@IsDateString({ strict: true })` validation and `normalizeDueDateInput()`.

---

## 2. Overdue, Due Today, and Upcoming Boundaries

A task due on `"2026-12-16"` represents a deadline for that entire calendar day—it must remain **Due Today** until the next day begins, regardless of whether the user lives in `UTC-5` or `UTC+3`.

### Half-Open UTC Interval `[dayStart, nextDayStart)`
Given a reference calendar date `YYYY-MM-DD` (`clientDate` sent by the browser from its local clock, or today's UTC date when omitted by CLI/API clients):

- `dayStart` = `YYYY-MM-DDT00:00:00.000Z`
- `nextDayStart` = `(YYYY-MM-DD + 1 day)T00:00:00.000Z`

Classification rules:
1. **Completed tasks (`status = 'COMPLETED'`)** are **never** classified as `OVERDUE`, `DUE_TODAY`, or `UPCOMING`.
2. **Overdue**: `status != 'COMPLETED'` AND `due_date IS NOT NULL` AND `due_date < dayStart`.
3. **Due Today**: `status != 'COMPLETED'` AND `due_date >= dayStart` AND `due_date < nextDayStart`.
4. **Upcoming**: `status != 'COMPLETED'` AND `due_date >= nextDayStart`.
5. **No Due Date**: `due_date IS NULL`.

---

## 3. Frontend Consistency (`frontend/src/utils/dateUtils.js`)

- `getTodayDateKey()` computes the browser's local `YYYY-MM-DD` calendar date using `getFullYear()`, `getMonth() + 1`, and `getDate()` (avoiding `.toISOString()` shifts late at night in non-UTC timezones).
- `extractDateKey(dueDate)` extracts the `YYYY-MM-DD` calendar date prefix from backend ISO timestamps (`"2026-12-16T00:00:00.000Z"` -> `"2026-12-16"`).
- `formatDueDate()` constructs a local `Date(year, month - 1, day)` solely for display formatting so `"2026-12-16"` always renders as `"Dec 16"` in every user timezone.
- When querying `GET /api/tasks?deadline=...`, the frontend passes `clientDate=YYYY-MM-DD` so PostgreSQL SQL filtering and React card badges always agree 100%.

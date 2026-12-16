/**
 * Date helpers for normalizing ISO timestamps and YYYY-MM-DD date-picker values
 * consistently without local timezone off-by-one shifts.
 */

export function getTodayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractDateKey(dateValue) {
  if (!dateValue) return null;
  if (typeof dateValue === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(dateValue.trim());
    if (match) return match[1];
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function differenceInCalendarDays(fromKey, toKey) {
  const [y1, m1, d1] = fromKey.split('-').map(Number);
  const [y2, m2, d2] = toKey.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (24 * 60 * 60 * 1000));
}

export function isTaskOverdue(task) {
  if (!task || task.status === 'COMPLETED' || !task.dueDate) return false;
  const dueKey = extractDateKey(task.dueDate);
  if (!dueKey) return false;
  return dueKey < getTodayDateKey();
}

export function isTaskDueToday(task) {
  if (!task || task.status === 'COMPLETED' || !task.dueDate) return false;
  const dueKey = extractDateKey(task.dueDate);
  if (!dueKey) return false;
  return dueKey === getTodayDateKey();
}

export function isTaskUpcoming(task) {
  if (!task || task.status === 'COMPLETED' || !task.dueDate) return false;
  const dueKey = extractDateKey(task.dueDate);
  if (!dueKey) return false;
  return dueKey > getTodayDateKey();
}

export function matchesDeadlineFilter(task, deadlineFilter) {
  if (!deadlineFilter || deadlineFilter === 'ALL') return true;
  if (deadlineFilter === 'OVERDUE') return isTaskOverdue(task);
  if (deadlineFilter === 'DUE_TODAY') return isTaskDueToday(task);
  if (deadlineFilter === 'UPCOMING') return isTaskUpcoming(task);
  if (deadlineFilter === 'NO_DUE_DATE') return !task?.dueDate;
  return true;
}

export function formatDueDate(dateValue) {
  const dateKey = extractDateKey(dateValue);
  if (!dateKey) return null;

  const [year, month, day] = dateKey.split('-').map(Number);
  const localDate = new Date(year, month - 1, day);
  const currentYear = new Date().getFullYear();

  return localDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: year !== currentYear ? 'numeric' : undefined,
  });
}

/**
 * Returns formatted label and visual variant for a task's deadline.
 */
export function getDeadlineBadgeInfo(task) {
  if (!task?.dueDate) return null;
  const dueKey = extractDateKey(task.dueDate);
  if (!dueKey) return null;

  const formatted = formatDueDate(dueKey);
  if (task.status === 'COMPLETED') {
    return {
      label: `Due ${formatted}`,
      variant: 'completed',
    };
  }

  const todayKey = getTodayDateKey();
  const deltaDays = differenceInCalendarDays(todayKey, dueKey);

  if (deltaDays < 0) {
    const overdueDays = Math.abs(deltaDays);
    return {
      label:
        overdueDays === 1
          ? `1 day overdue (${formatted})`
          : `${overdueDays} days overdue (${formatted})`,
      variant: 'overdue',
    };
  }

  if (deltaDays === 0) {
    return {
      label: 'Due Today',
      variant: 'today',
    };
  }

  if (deltaDays === 1) {
    return {
      label: `Due Tomorrow (${formatted})`,
      variant: 'upcoming',
    };
  }

  return {
    label: `Due ${formatted}`,
    variant: 'upcoming',
  };
}

export function computeTaskCounts(tasks = []) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'COMPLETED').length;
  const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const pending = tasks.filter((t) => t.status === 'PENDING').length;
  const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
  const today = tasks.filter((t) => isTaskDueToday(t)).length;
  const upcoming = tasks.filter((t) => isTaskUpcoming(t)).length;
  const completionPercentage =
    total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    inProgress,
    pending,
    overdue,
    today,
    upcoming,
    completionPercentage,
  };
}

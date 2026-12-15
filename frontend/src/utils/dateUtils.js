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

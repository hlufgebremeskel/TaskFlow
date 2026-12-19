import React from 'react';
import TaskCard from './TaskCard';
import EmptyState from '../common/EmptyState';
import LoadingSpinner from '../common/LoadingSpinner';
import Notification from '../common/Notification';

/**
 * TaskList container component.
 * Renders loading, error, empty state, or grid of TaskCards.
 */
export default function TaskList({
  tasks = [],
  categories = [],
  isLoading = false,
  error = '',
  onRetry,
  togglingTaskId = null,
  onToggleComplete,
  onEdit,
  onDelete,
  onOpenCreateTask,
  emptyTitle = 'No tasks found',
  emptyDescription = 'There are no tasks matching your selected filters or search query.',
  emptyActionLabel,
  onEmptyAction,
}) {
  if (isLoading) {
    return <LoadingSpinner label="Loading your tasks..." className="py-20" />;
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-4">
        <Notification type="error" message={error} />
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  if (tasks.length === 0) {
    const resolvedLabel =
      emptyActionLabel ?? (onOpenCreateTask ? 'Create New Task' : undefined);
    const resolvedAction = onEmptyAction ?? onOpenCreateTask;

    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={resolvedLabel}
        onAction={resolvedAction}
      />
    );
  }

  const categoryMap = categories.reduce((acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  }, {});

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          category={categoryMap[task.categoryId] || task.category}
          isToggling={togglingTaskId === task.id}
          onToggleComplete={onToggleComplete}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

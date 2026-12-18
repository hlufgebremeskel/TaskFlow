import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, SlidersHorizontal } from 'lucide-react';
import SearchBar from '../components/tasks/SearchBar';
import FilterPanel from '../components/tasks/FilterPanel';
import TaskList from '../components/tasks/TaskList';
import ConfirmDialog from '../components/common/ConfirmDialog';
import taskService from '../services/taskService';
import {
  getTodayDateKey,
  matchesDeadlineFilter,
} from '../utils/dateUtils';
import { getApiErrorMessage } from '../utils/errorUtils';

/**
 * TasksPage component.
 * Connects priority and deadline filters directly to GET /api/tasks while supporting
 * responsive search, sorting, status filtering, and pagination.
 */
export default function TasksPage({ presetFilter = null }) {
  const {
    tasks,
    meta,
    isLoadingTasks,
    tasksError,
    togglingTaskId,
    categories,
    searchQuery,
    setSearchQuery,
    onRefreshTasks,
    onToggleComplete,
    onDeleteTask,
    onOpenCreateTask,
    onEditTask,
  } = useOutletContext();

  const [searchParams, setSearchParams] = useSearchParams();

  const presetDeadline =
    presetFilter?.mode === 'TODAY'
      ? 'DUE_TODAY'
      : presetFilter?.mode === 'UPCOMING'
      ? 'UPCOMING'
      : 'ALL';

  const [statusFilter, setStatusFilter] = useState(
    presetFilter?.status || searchParams.get('status') || 'ALL',
  );
  const [priorityFilter, setPriorityFilter] = useState(
    presetFilter?.priority || searchParams.get('priority') || 'ALL',
  );
  const [deadlineFilter, setDeadlineFilter] = useState(
    presetDeadline !== 'ALL'
      ? presetDeadline
      : searchParams.get('deadline') || 'ALL',
  );
  const [categoryFilter, setCategoryFilter] = useState(
    presetFilter?.category || searchParams.get('category') || 'ALL',
  );
  const [sortBy, setSortBy] = useState('CREATED_DESC');
  const [isFilterOpen, setIsFilterOpen] = useState(true);

  const [backendFilteredState, setBackendFilteredState] = useState({
    active: false,
    data: [],
    meta: null,
    isLoading: false,
    error: '',
  });

  const [deleteTaskId, setDeleteTaskId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setStatusFilter(presetFilter?.status || searchParams.get('status') || 'ALL');
    setPriorityFilter(
      presetFilter?.priority || searchParams.get('priority') || 'ALL',
    );
    setDeadlineFilter(
      presetDeadline !== 'ALL'
        ? presetDeadline
        : searchParams.get('deadline') || 'ALL',
    );
    setCategoryFilter(
      presetFilter?.category || searchParams.get('category') || 'ALL',
    );
  }, [
    presetDeadline,
    presetFilter?.status,
    presetFilter?.priority,
    presetFilter?.category,
    searchParams,
  ]);

  const usesBackendFilter =
    priorityFilter !== 'ALL' ||
    deadlineFilter !== 'ALL' ||
    categoryFilter !== 'ALL';

  const loadBackendFilteredTasks = useCallback(
    async (page = 1) => {
      if (!usesBackendFilter) {
        setBackendFilteredState({
          active: false,
          data: [],
          meta: null,
          isLoading: false,
          error: '',
        });
        return;
      }

      setBackendFilteredState((prev) => ({
        ...prev,
        active: true,
        isLoading: true,
        error: '',
      }));

      try {
        const result = await taskService.getTasks({
          page,
          limit: 100,
          priority: priorityFilter,
          deadline: deadlineFilter,
          categoryId: categoryFilter,
          clientDate: getTodayDateKey(),
        });
        setBackendFilteredState({
          active: true,
          data: Array.isArray(result?.data) ? result.data : [],
          meta: result?.meta || null,
          isLoading: false,
          error: '',
        });
      } catch (err) {
        setBackendFilteredState((prev) => ({
          ...prev,
          active: true,
          isLoading: false,
          error: getApiErrorMessage(err, 'Failed to filter tasks.'),
        }));
      }
    },
    [usesBackendFilter, priorityFilter, deadlineFilter, categoryFilter],
  );

  // Re-fetch backend-filtered list whenever filter params or shared tasks mutate
  useEffect(() => {
    loadBackendFilteredTasks(1);
  }, [loadBackendFilteredTasks, tasks]);

  const sourceTasks = usesBackendFilter ? backendFilteredState.data : tasks;
  const activeMeta = usesBackendFilter ? backendFilteredState.meta : meta;
  const activeLoading = usesBackendFilter
    ? backendFilteredState.isLoading
    : isLoadingTasks;
  const activeError = usesBackendFilter
    ? backendFilteredState.error
    : tasksError;

  const filteredTasks = useMemo(() => {
    return sourceTasks
      .filter((task) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const titleMatch = task.title.toLowerCase().includes(q);
          const descMatch = (task.description || '').toLowerCase().includes(q);
          if (!titleMatch && !descMatch) return false;
        }

        if (statusFilter !== 'ALL' && task.status !== statusFilter) {
          return false;
        }

        if (priorityFilter !== 'ALL' && task.priority !== priorityFilter) {
          return false;
        }

        if (!matchesDeadlineFilter(task, deadlineFilter)) {
          return false;
        }

        if (categoryFilter !== 'ALL' && task.categoryId !== categoryFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'CREATED_DESC') {
          return new Date(b.createdAt) - new Date(a.createdAt);
        }
        if (sortBy === 'CREATED_ASC') {
          return new Date(a.createdAt) - new Date(b.createdAt);
        }
        if (sortBy === 'DUE_ASC') {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate) - new Date(b.dueDate);
        }
        if (sortBy === 'PRIORITY_DESC') {
          const weight = { HIGH: 3, MEDIUM: 2, LOW: 1 };
          return (weight[b.priority] || 0) - (weight[a.priority] || 0);
        }
        return 0;
      });
  }, [
    sourceTasks,
    searchQuery,
    statusFilter,
    priorityFilter,
    deadlineFilter,
    categoryFilter,
    sortBy,
  ]);

  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    if (!presetFilter) {
      const nextParams = new URLSearchParams(searchParams);
      if (nextCategory === 'ALL') {
        nextParams.delete('category');
      } else {
        nextParams.set('category', nextCategory);
      }
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setDeadlineFilter(presetDeadline !== 'ALL' ? presetDeadline : 'ALL');
    setCategoryFilter('ALL');
    setSearchQuery('');
    if (searchParams.toString()) {
      setSearchParams({});
    }
  };

  const confirmDelete = async () => {
    if (!deleteTaskId || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteTask(deleteTaskId);
      setDeleteTaskId(null);
    } catch {
      setDeleteTaskId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePageChange = (nextPage) => {
    if (usesBackendFilter) {
      loadBackendFilteredTasks(nextPage);
    } else {
      onRefreshTasks({ page: nextPage });
    }
  };

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === categoryFilter) || null,
    [categories, categoryFilter],
  );

  const pageTitle =
    presetFilter?.mode === 'TODAY'
      ? 'Tasks Due Today'
      : presetFilter?.mode === 'UPCOMING'
      ? 'Upcoming Tasks'
      : deadlineFilter === 'OVERDUE'
      ? 'Overdue Tasks'
      : activeCategory
      ? `${activeCategory.name} Tasks`
      : 'All Tasks';

  const pageDescription =
    presetFilter?.mode === 'TODAY'
      ? 'Focus on what needs to be delivered before the end of the day.'
      : presetFilter?.mode === 'UPCOMING'
      ? 'Plan ahead for upcoming deadlines scheduled in the near future.'
      : 'Organize, prioritize, and track all your tasks in one unified view.';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{pageDescription}</p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateTask}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Task</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onClear={() => setSearchQuery('')}
              matchCount={filteredTasks.length}
            />
          </div>
          <button
            type="button"
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2 text-xs font-semibold ${
              isFilterOpen
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Toggle Filter Options"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>

        {isFilterOpen && (
          <FilterPanel
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            priorityFilter={priorityFilter}
            onPriorityChange={setPriorityFilter}
            deadlineFilter={deadlineFilter}
            onDeadlineChange={setDeadlineFilter}
            categoryFilter={categoryFilter}
            onCategoryChange={handleCategoryChange}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onResetFilters={handleResetFilters}
            categories={categories}
          />
        )}
      </div>

      {/* Task List Grid */}
      <TaskList
        tasks={filteredTasks}
        categories={categories}
        isLoading={activeLoading}
        error={activeError}
        onRetry={() =>
          usesBackendFilter
            ? loadBackendFilteredTasks(1)
            : onRefreshTasks()
        }
        togglingTaskId={togglingTaskId}
        onToggleComplete={onToggleComplete}
        onEdit={onEditTask}
        onDelete={(id) => setDeleteTaskId(id)}
        onOpenCreateTask={onOpenCreateTask}
      />

      {/* Backend Pagination Controls */}
      {activeMeta?.totalPages > 1 && (
        <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm text-xs text-slate-600">
          <span>
            Page <strong>{activeMeta.page}</strong> of{' '}
            <strong>{activeMeta.totalPages}</strong> ({activeMeta.total} total tasks)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeMeta.hasPreviousPage || activeLoading}
              onClick={() => handlePageChange(activeMeta.page - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={!activeMeta.hasNextPage || activeLoading}
              onClick={() => handlePageChange(activeMeta.page + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTaskId)}
        title="Delete Task"
        message="Are you sure you want to delete this task? This action cannot be reversed."
        confirmLabel="Delete Task"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTaskId(null)}
      />
    </div>
  );
}

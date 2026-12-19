import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Plus, SlidersHorizontal } from 'lucide-react';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PaginationControls from '../components/common/PaginationControls';
import FilterPanel from '../components/tasks/FilterPanel';
import SearchBar from '../components/tasks/SearchBar';
import TaskList from '../components/tasks/TaskList';
import { useDebounce } from '../hooks/useDebounce';
import { usePaginatedTasks } from '../hooks/usePaginatedTasks';

const TASKS_PAGE_LIMIT = 12;

/**
 * TasksPage component.
 * Connects status, priority, deadline, category, search, sorting, and pagination
 * directly to GET /api/tasks while preserving URL query state and instant UX.
 */
export default function TasksPage({ presetFilter = null }) {
  const {
    tasks: sharedTasks,
    togglingTaskId,
    categories,
    searchQuery,
    setSearchQuery,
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
  const [sortBy, setSortBy] = useState(
    searchParams.get('sortBy') || 'CREATED_DESC',
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterOpen, setIsFilterOpen] = useState(true);

  const [deleteTaskId, setDeleteTaskId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const debouncedSearch = useDebounce(searchQuery.trim(), 280);

  // Sync URL query params or route presets into filter state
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
    setSortBy(searchParams.get('sortBy') || 'CREATED_DESC');
    setCurrentPage(1);
  }, [
    presetDeadline,
    presetFilter?.status,
    presetFilter?.priority,
    presetFilter?.category,
    searchParams,
  ]);

  // Reset pagination whenever debounced search text changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  const handlePageClamp = useCallback((clampedPage) => {
    setCurrentPage(clampedPage);
  }, []);

  const {
    tasks: pageTasks,
    meta: pageMeta,
    isLoading,
    error,
    reload,
  } = usePaginatedTasks({
    page: currentPage,
    limit: TASKS_PAGE_LIMIT,
    status: statusFilter,
    priority: priorityFilter,
    deadline: deadlineFilter,
    categoryId: categoryFilter,
    search: debouncedSearch,
    sortBy,
    syncTrigger: sharedTasks,
    onPageClamp: handlePageClamp,
  });

  const syncQueryParam = useCallback(
    (key, value, defaultValue = 'ALL') => {
      if (presetFilter) return;
      const nextParams = new URLSearchParams(searchParams);
      if (!value || value === defaultValue) {
        nextParams.delete(key);
      } else {
        nextParams.set(key, value);
      }
      setSearchParams(nextParams, { replace: true });
    },
    [presetFilter, searchParams, setSearchParams],
  );

  const handleStatusChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
    syncQueryParam('status', nextStatus);
  };

  const handlePriorityChange = (nextPriority) => {
    setPriorityFilter(nextPriority);
    setCurrentPage(1);
    syncQueryParam('priority', nextPriority);
  };

  const handleDeadlineChange = (nextDeadline) => {
    setDeadlineFilter(nextDeadline);
    setCurrentPage(1);
    syncQueryParam('deadline', nextDeadline);
  };

  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    setCurrentPage(1);
    syncQueryParam('category', nextCategory);
  };

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort);
    setCurrentPage(1);
    syncQueryParam('sortBy', nextSort, 'CREATED_DESC');
  };

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setDeadlineFilter(presetDeadline !== 'ALL' ? presetDeadline : 'ALL');
    setCategoryFilter('ALL');
    setSortBy('CREATED_DESC');
    setSearchQuery('');
    setCurrentPage(1);
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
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

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === categoryFilter) || null,
    [categories, categoryFilter],
  );

  const hasCustomFilters =
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    (presetDeadline === 'ALL' && deadlineFilter !== 'ALL') ||
    categoryFilter !== 'ALL' ||
    Boolean(debouncedSearch) ||
    sortBy !== 'CREATED_DESC';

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
      : 'Organize, filter, search, and prioritize all your tasks with live server-side pagination.';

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
              matchCount={pageMeta?.total ?? pageTasks.length}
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
            onStatusChange={handleStatusChange}
            priorityFilter={priorityFilter}
            onPriorityChange={handlePriorityChange}
            deadlineFilter={deadlineFilter}
            onDeadlineChange={handleDeadlineChange}
            showDeadlineFilter={presetDeadline === 'ALL'}
            categoryFilter={categoryFilter}
            onCategoryChange={handleCategoryChange}
            sortBy={sortBy}
            onSortChange={handleSortChange}
            onResetFilters={handleResetFilters}
            hasExtraActiveFilters={Boolean(searchQuery.trim())}
            categories={categories}
          />
        )}
      </div>

      {/* Results Count Summary */}
      {!isLoading && !error && (
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            Showing <strong>{pageTasks.length}</strong> of{' '}
            <strong>{pageMeta?.total ?? pageTasks.length}</strong> matching tasks
          </span>
        </div>
      )}

      {/* Task List Grid */}
      <TaskList
        tasks={pageTasks}
        categories={categories}
        isLoading={isLoading}
        error={error}
        onRetry={reload}
        togglingTaskId={togglingTaskId}
        onToggleComplete={onToggleComplete}
        onEdit={onEditTask}
        onDelete={(id) => setDeleteTaskId(id)}
        onOpenCreateTask={onOpenCreateTask}
        emptyTitle={hasCustomFilters ? 'No matching tasks found' : 'No tasks yet'}
        emptyDescription={
          hasCustomFilters
            ? 'No tasks match your combined filter, search, or category selection. Try adjusting or clearing your filters.'
            : 'Create your first task to start organizing your schedule and priorities.'
        }
        emptyActionLabel={hasCustomFilters ? 'Clear All Filters' : 'Create New Task'}
        onEmptyAction={hasCustomFilters ? handleResetFilters : onOpenCreateTask}
      />

      {/* Backend Pagination Controls */}
      <PaginationControls
        meta={pageMeta}
        isLoading={isLoading}
        onPageChange={setCurrentPage}
      />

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

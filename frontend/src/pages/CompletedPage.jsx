import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PaginationControls from '../components/common/PaginationControls';
import FilterPanel from '../components/tasks/FilterPanel';
import SearchBar from '../components/tasks/SearchBar';
import TaskList from '../components/tasks/TaskList';
import { useDebounce } from '../hooks/useDebounce';
import { usePaginatedTasks } from '../hooks/usePaginatedTasks';

const COMPLETED_PAGE_LIMIT = 12;

/**
 * CompletedPage view.
 * Dedicated searchable, filterable, paginated archive for completed tasks backed by PostgreSQL.
 */
export default function CompletedPage() {
  const {
    tasks: sharedTasks,
    togglingTaskId,
    categories,
    searchQuery,
    setSearchQuery,
    onToggleComplete,
    onDeleteTask,
    onEditTask,
  } = useOutletContext();

  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('CREATED_DESC');
  const [currentPage, setCurrentPage] = useState(1);

  const [deleteTaskId, setDeleteTaskId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const debouncedSearch = useDebounce(searchQuery.trim(), 280);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  const handlePageClamp = useCallback((clampedPage) => {
    setCurrentPage(clampedPage);
  }, []);

  const {
    tasks: completedTasks,
    meta: pageMeta,
    isLoading,
    error,
    reload,
  } = usePaginatedTasks({
    page: currentPage,
    limit: COMPLETED_PAGE_LIMIT,
    status: 'COMPLETED',
    priority: priorityFilter,
    categoryId: categoryFilter,
    search: debouncedSearch,
    sortBy,
    syncTrigger: sharedTasks,
    onPageClamp: handlePageClamp,
  });

  const handlePriorityChange = (nextPriority) => {
    setPriorityFilter(nextPriority);
    setCurrentPage(1);
  };

  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    setCurrentPage(1);
  };

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setPriorityFilter('ALL');
    setCategoryFilter('ALL');
    setSortBy('CREATED_DESC');
    setSearchQuery('');
    setCurrentPage(1);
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

  const totalCompletedCount = pageMeta?.total ?? completedTasks.length;
  const hasFilters =
    priorityFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    Boolean(debouncedSearch) ||
    sortBy !== 'CREATED_DESC';

  return (
    <div className="space-y-6">
      {/* Celebration Header */}
      <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 rounded-2xl p-6 border border-emerald-200/60 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Completed Tasks Archive
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {totalCompletedCount === 1
                  ? '1 completed task matches your view.'
                  : `${totalCompletedCount} completed tasks recorded.`}{' '}
                Click any task check icon to reopen it back to pending.
              </p>
            </div>
          </div>
          <Link
            to="/tasks"
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-sm transition-colors self-start sm:self-auto"
          >
            Back to All Tasks
          </Link>
        </div>
      </div>

      {/* Search and Refine Controls */}
      <div className="space-y-3">
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="Search completed tasks by title or description..."
          matchCount={totalCompletedCount}
        />

        <FilterPanel
          showStatusFilter={false}
          showDeadlineFilter={false}
          priorityFilter={priorityFilter}
          onPriorityChange={handlePriorityChange}
          categoryFilter={categoryFilter}
          onCategoryChange={handleCategoryChange}
          sortBy={sortBy}
          onSortChange={handleSortChange}
          onResetFilters={handleResetFilters}
          hasExtraActiveFilters={Boolean(searchQuery.trim())}
          categories={categories}
        />
      </div>

      {/* Task List */}
      <TaskList
        tasks={completedTasks}
        categories={categories}
        isLoading={isLoading}
        error={error}
        onRetry={reload}
        togglingTaskId={togglingTaskId}
        onToggleComplete={onToggleComplete}
        onEdit={onEditTask}
        onDelete={(id) => setDeleteTaskId(id)}
        emptyTitle={hasFilters ? 'No matching completed tasks' : 'No completed tasks yet'}
        emptyDescription={
          hasFilters
            ? 'No completed tasks match your search or selected filters.'
            : 'Complete your first task from the dashboard or task list to celebrate your wins here.'
        }
        emptyActionLabel={hasFilters ? 'Clear All Filters' : undefined}
        onEmptyAction={hasFilters ? handleResetFilters : undefined}
      />

      {/* Pagination */}
      <PaginationControls
        meta={pageMeta}
        isLoading={isLoading}
        onPageChange={setCurrentPage}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTaskId)}
        title="Delete Task"
        message="Are you sure you want to permanently delete this task record?"
        confirmLabel="Delete"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTaskId(null)}
      />
    </div>
  );
}

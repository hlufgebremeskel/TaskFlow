import React from 'react';
import { RotateCcw } from 'lucide-react';

/**
 * FilterPanel component.
 * Allows filtering by status, priority, deadline, category, and sorting preferences.
 */
export default function FilterPanel({
  statusFilter = 'ALL',
  onStatusChange,
  showStatusFilter = true,
  priorityFilter = 'ALL',
  onPriorityChange,
  deadlineFilter = 'ALL',
  onDeadlineChange,
  showDeadlineFilter = true,
  categoryFilter = 'ALL',
  onCategoryChange,
  sortBy = 'CREATED_DESC',
  onSortChange,
  onResetFilters,
  hasExtraActiveFilters = false,
  categories = [],
}) {
  const statusOptions = [
    { value: 'ALL', label: 'All Statuses' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'IN_PROGRESS', label: 'In Progress' },
    { value: 'COMPLETED', label: 'Completed' },
  ];

  const priorityOptions = [
    { value: 'ALL', label: 'All Priorities' },
    { value: 'HIGH', label: 'High Priority' },
    { value: 'MEDIUM', label: 'Medium Priority' },
    { value: 'LOW', label: 'Low Priority' },
  ];

  const deadlineOptions = [
    { value: 'ALL', label: 'All Deadlines' },
    { value: 'OVERDUE', label: 'Overdue' },
    { value: 'DUE_TODAY', label: 'Due Today' },
    { value: 'UPCOMING', label: 'Upcoming' },
    { value: 'NO_DUE_DATE', label: 'No Due Date' },
  ];

  const sortOptions = [
    { value: 'CREATED_DESC', label: 'Newest First' },
    { value: 'CREATED_ASC', label: 'Oldest First' },
    { value: 'DUE_ASC', label: 'Due Soonest' },
    { value: 'DUE_DESC', label: 'Due Latest' },
    { value: 'PRIORITY_DESC', label: 'Highest Priority' },
    { value: 'PRIORITY_ASC', label: 'Lowest Priority' },
  ];

  const hasActiveFilters =
    (showStatusFilter && statusFilter !== 'ALL') ||
    priorityFilter !== 'ALL' ||
    (showDeadlineFilter && deadlineFilter !== 'ALL') ||
    categoryFilter !== 'ALL' ||
    sortBy !== 'CREATED_DESC' ||
    hasExtraActiveFilters;

  const gridColsClass = showDeadlineFilter
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    : 'grid-cols-1 sm:grid-cols-3';

  return (
    <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-3">
      {/* Status Segmented Tabs + Reset */}
      {(showStatusFilter || (hasActiveFilters && onResetFilters)) && (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {showStatusFilter ? (
              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                {statusOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onStatusChange && onStatusChange(opt.value)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-all ${
                      statusFilter === opt.value
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Refine Completed Tasks
              </span>
            )}

            {hasActiveFilters && onResetFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div className="h-px bg-slate-100" />
        </>
      )}

      {/* Filter Dropdowns Grid */}
      <div className={`grid ${gridColsClass} gap-3`}>
        {/* Priority Filter */}
        <div>
          <label
            htmlFor="filter-priority"
            className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1"
          >
            Priority
          </label>
          <select
            id="filter-priority"
            value={priorityFilter}
            onChange={(e) => onPriorityChange(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          >
            {priorityOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Deadline Filter */}
        {showDeadlineFilter && (
          <div>
            <label
              htmlFor="filter-deadline"
              className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1"
            >
              Deadline
            </label>
            <select
              id="filter-deadline"
              value={deadlineFilter}
              onChange={(e) => onDeadlineChange && onDeadlineChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            >
              {deadlineOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Category Filter */}
        <div>
          <label
            htmlFor="filter-category"
            className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Sort Options */}
        <div>
          <label
            htmlFor="filter-sort"
            className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1"
          >
            Sort By
          </label>
          <select
            id="filter-sort"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import DashboardStats from '../components/dashboard/DashboardStats';
import TaskCard from '../components/tasks/TaskCard';
import ConfirmDialog from '../components/common/ConfirmDialog';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Notification from '../components/common/Notification';
import { useAuth } from '../hooks/useAuth';
import {
  isTaskDueToday,
  isTaskOverdue,
} from '../utils/dateUtils';

/**
 * DashboardPage overview.
 * Displays real-time PostgreSQL user statistics alongside urgent & high-priority task previews.
 */
export default function DashboardPage() {
  const {
    tasks,
    isLoadingTasks,
    tasksError,
    dashboardStats,
    isLoadingStats,
    statsError,
    togglingTaskId,
    categories,
    onRefreshTasks,
    onRefreshStats,
    onToggleComplete,
    onDeleteTask,
    onOpenCreateTask,
    onEditTask,
  } = useOutletContext();

  const { user } = useAuth();
  const [deleteTaskId, setDeleteTaskId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const firstName = user?.fullName?.trim().split(' ')[0] || 'there';
  const stats = dashboardStats;

  const categoryMap = categories.reduce((acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  }, {});

  const urgentTasks = tasks
    .filter((t) => isTaskOverdue(t) || isTaskDueToday(t))
    .slice(0, 4);

  const highPriorityTasks = tasks
    .filter((t) => t.priority === 'HIGH' && t.status !== 'COMPLETED')
    .slice(0, 4);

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

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {firstName}! 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is what needs your attention today across your active tasks and priorities.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/tasks"
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-sm transition-colors"
          >
            View All Tasks
          </Link>
          <button
            type="button"
            onClick={onOpenCreateTask}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-sm transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {statsError || tasksError ? (
        <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-4">
          <Notification type="error" message={statsError || tasksError} />
          <button
            type="button"
            onClick={() => {
              onRefreshStats();
              onRefreshTasks();
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
          >
            Retry Loading Dashboard
          </button>
        </div>
      ) : isLoadingStats || isLoadingTasks ? (
        <LoadingSpinner label="Loading your dashboard..." className="py-20" />
      ) : (
        <>
          {/* Main Stats Cards Grid */}
          <DashboardStats stats={stats} />

          {/* Two-Column Section: Urgent Alerts & High Priority Focus */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Urgent & Due Today */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Urgent &amp; Overdue
                    </h3>
                    <p className="text-xs text-slate-400">
                      Deadlines requiring immediate action
                    </p>
                  </div>
                </div>
                <Link
                  to={stats.overdue > 0 ? '/tasks?deadline=OVERDUE' : '/tasks/today'}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  <span>{stats.overdue > 0 ? 'See overdue' : 'See all'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {urgentTasks.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                  <span>Great job! No overdue or due-today tasks right now.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {urgentTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      category={categoryMap[task.categoryId] || task.category}
                      isToggling={togglingTaskId === task.id}
                      onToggleComplete={onToggleComplete}
                      onEdit={onEditTask}
                      onDelete={(id) => setDeleteTaskId(id)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* High Priority Focus */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      High Priority Focus
                    </h3>
                    <p className="text-xs text-slate-400">
                      Critical objectives to tackle next
                    </p>
                  </div>
                </div>
                <Link
                  to="/tasks?priority=HIGH"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  <span>See all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {highPriorityTasks.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                  <span>No outstanding high-priority tasks.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {highPriorityTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      category={categoryMap[task.categoryId] || task.category}
                      isToggling={togglingTaskId === task.id}
                      onToggleComplete={onToggleComplete}
                      onEdit={onEditTask}
                      onDelete={(id) => setDeleteTaskId(id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Confirmation Dialog for Task Deletion */}
      <ConfirmDialog
        isOpen={Boolean(deleteTaskId)}
        title="Delete Task"
        message="Are you sure you want to permanently delete this task? This action cannot be reversed."
        confirmLabel="Delete Task"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTaskId(null)}
      />
    </div>
  );
}

import React, { useCallback, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import CategoryModal from '../components/categories/CategoryModal';
import TaskModal from '../components/tasks/TaskModal';
import Notification from '../components/common/Notification';
import { useAuth } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { useDashboardStats } from '../hooks/useDashboardStats';
import { useTasks } from '../hooks/useTasks';

/**
 * Main application layout shell.
 * Coordinates authenticated user session, tasks and categories CRUD state, sidebar, navbar, and shared modals.
 */
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const {
    tasks,
    meta,
    isLoading: isLoadingTasks,
    error: tasksError,
    notification,
    showNotification,
    clearNotification,
    togglingTaskId,
    fetchTasks,
    createTask,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
  } = useTasks();

  const handleCategoryChanged = useCallback(async () => {
    await fetchTasks(undefined, { silent: true });
  }, [fetchTasks]);

  const {
    categories,
    isLoading: isLoadingCategories,
    error: categoriesError,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useCategories({
    onNotify: showNotification,
    onCategoryChanged: handleCategoryChanged,
  });

  const {
    stats: dashboardStats,
    isLoading: isLoadingStats,
    error: statsError,
    reload: reloadStats,
  } = useDashboardStats({ syncTrigger: tasks });

  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const taskCounts = {
    total: dashboardStats.total,
    completed: dashboardStats.completed,
    today: dashboardStats.dueToday,
    upcoming: dashboardStats.upcoming,
  };

  const handleSaveTask = async (taskPayload) => {
    if (editingTask) {
      await updateTask(editingTask.id, taskPayload);
    } else {
      await createTask(taskPayload);
    }
    await fetchCategories({ silent: true });
    setEditingTask(null);
    setIsTaskModalOpen(false);
  };

  const handleDeleteTaskWithCategorySync = useCallback(
    async (taskId) => {
      await deleteTask(taskId);
      await fetchCategories({ silent: true });
    },
    [deleteTask, fetchCategories],
  );

  const handleSaveCategory = async (categoryPayload) => {
    if (editingCategory) {
      await updateCategory(editingCategory.id, categoryPayload);
    } else {
      await createCategory(categoryPayload);
    }
    setEditingCategory(null);
    setIsCategoryModalOpen(false);
  };

  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setIsCategoryModalOpen(true);
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Desktop Sidebar (visible on md+) */}
      <div className="hidden md:flex shrink-0">
        <Sidebar
          user={user}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
          categories={categories}
          taskCounts={taskCounts}
          onOpenCreateTask={() => {
            setEditingTask(null);
            setIsTaskModalOpen(true);
          }}
          onOpenCreateCategory={openCreateCategoryModal}
        />
      </div>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-50 w-64 max-w-[80vw] h-full shadow-2xl">
            <Sidebar
              user={user}
              onLogout={handleLogout}
              isLoggingOut={isLoggingOut}
              categories={categories}
              taskCounts={taskCounts}
              onCloseMobile={() => setIsMobileSidebarOpen(false)}
              onOpenCreateTask={() => {
                setEditingTask(null);
                setIsTaskModalOpen(true);
              }}
              onOpenCreateCategory={openCreateCategoryModal}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar
          user={user}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          onOpenCreateTask={() => {
            setEditingTask(null);
            setIsTaskModalOpen(true);
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-4">
            {notification && (
              <Notification
                type={notification.type}
                message={notification.message}
                onClose={clearNotification}
              />
            )}

            <Outlet
              context={{
                tasks,
                meta,
                isLoadingTasks,
                tasksError,
                dashboardStats,
                isLoadingStats,
                statsError,
                togglingTaskId,
                categories,
                isLoadingCategories,
                categoriesError,
                searchQuery,
                setSearchQuery,
                onRefreshTasks: fetchTasks,
                onRefreshStats: reloadStats,
                onToggleComplete: toggleTaskCompletion,
                onDeleteTask: handleDeleteTaskWithCategorySync,
                onOpenCreateTask: () => {
                  setEditingTask(null);
                  setIsTaskModalOpen(true);
                },
                onEditTask: (task) => {
                  setEditingTask(task);
                  setIsTaskModalOpen(true);
                },
                onRefreshCategories: fetchCategories,
                onOpenCreateCategory: openCreateCategoryModal,
                onEditCategory: (category) => {
                  setEditingCategory(category);
                  setIsCategoryModalOpen(true);
                },
                onDeleteCategory: deleteCategory,
              }}
            />
          </div>
        </main>
      </div>

      {/* Shared Create / Edit Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
        initialData={editingTask}
        categories={categories}
      />

      {/* Shared Create / Edit Category Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
        initialData={editingCategory}
      />
    </div>
  );
}

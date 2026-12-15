import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import TaskModal from '../components/tasks/TaskModal';
import Notification from '../components/common/Notification';
import { useAuth } from '../hooks/useAuth';
import { useTasks } from '../hooks/useTasks';
import { computeTaskCounts } from '../utils/dateUtils';

/**
 * Main application layout shell.
 * Coordinates authenticated user session, backend task CRUD state, sidebar, navbar, and shared modals.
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
    clearNotification,
    togglingTaskId,
    fetchTasks,
    createTask,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
  } = useTasks();

  // Categories integration arrives in Phase 9 (Category Management API)
  const [categories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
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

  const taskCounts = computeTaskCounts(tasks);

  const handleSaveTask = async (taskPayload) => {
    if (editingTask) {
      await updateTask(editingTask.id, taskPayload);
    } else {
      await createTask(taskPayload);
    }
    setEditingTask(null);
    setIsTaskModalOpen(false);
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
          onOpenCreateCategory={() => navigate('/categories')}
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
              onOpenCreateCategory={() => navigate('/categories')}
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
                togglingTaskId,
                categories,
                searchQuery,
                setSearchQuery,
                onRefreshTasks: fetchTasks,
                onToggleComplete: toggleTaskCompletion,
                onDeleteTask: deleteTask,
                onOpenCreateTask: () => {
                  setEditingTask(null);
                  setIsTaskModalOpen(true);
                },
                onEditTask: (task) => {
                  setEditingTask(task);
                  setIsTaskModalOpen(true);
                },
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
    </div>
  );
}

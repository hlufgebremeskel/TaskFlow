import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import PublicRoute from './components/auth/PublicRoute';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import TasksPage from './pages/TasksPage';
import CompletedPage from './pages/CompletedPage';
import CategoriesPage from './pages/CategoriesPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { MOCK_TASKS, MOCK_CATEGORIES } from './utils/mockData';

export default function App() {
  // Temporary mock task/category state until backend task & category CRUD integration (Phases 7-11)
  const [tasks, setTasks] = useState(MOCK_TASKS);
  const [categories, setCategories] = useState(MOCK_CATEGORIES);
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected Application Routes */}
          <Route element={<ProtectedRoute />}>
            <Route
              path="/"
              element={
                <DashboardLayout
                  tasks={tasks}
                  setTasks={setTasks}
                  categories={categories}
                  setCategories={setCategories}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                />
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route
                path="tasks/today"
                element={<TasksPage presetFilter={{ mode: 'TODAY' }} />}
              />
              <Route
                path="tasks/upcoming"
                element={<TasksPage presetFilter={{ mode: 'UPCOMING' }} />}
              />
              <Route path="tasks/completed" element={<CompletedPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

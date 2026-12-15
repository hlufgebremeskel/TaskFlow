import React from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { Tags } from 'lucide-react';
import CategoryList from '../components/categories/CategoryList';
import EmptyState from '../components/common/EmptyState';

/**
 * CategoriesPage component.
 * Full Category Management API integration is scheduled for Phase 9.
 */
export default function CategoriesPage() {
  const { categories, tasks } = useOutletContext();
  const navigate = useNavigate();

  const categoriesWithCounts = categories.map((cat) => {
    const count = tasks.filter((t) => t.categoryId === cat.id).length;
    return { ...cat, taskCount: count };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Categories
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Organize tasks into structured projects, personal goals, and workstreams.
        </p>
      </div>

      {categoriesWithCounts.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Category Management Coming in Phase 9"
          description="Backend task CRUD is active now. Custom category creation, colors, and task-category assignments will be connected in Phase 9."
          actionLabel="Go to All Tasks"
          onAction={() => navigate('/tasks')}
        />
      ) : (
        <CategoryList
          categories={categoriesWithCounts}
          onSelectCategory={(id) => navigate(`/tasks?category=${id}`)}
        />
      )}
    </div>
  );
}

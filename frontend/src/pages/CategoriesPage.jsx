import React, { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Plus, Tags } from 'lucide-react';
import CategoryList from '../components/categories/CategoryList';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Notification from '../components/common/Notification';

/**
 * CategoriesPage component.
 * Provides full category management: create, rename/recolor, delete, and task filtering navigation.
 */
export default function CategoriesPage() {
  const {
    categories,
    isLoadingCategories,
    categoriesError,
    onRefreshCategories,
    onOpenCreateCategory,
    onEditCategory,
    onDeleteCategory,
  } = useOutletContext();

  const navigate = useNavigate();
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingCategory || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteCategory(deletingCategory.id);
      setDeletingCategory(null);
    } catch {
      setDeletingCategory(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Categories
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Organize tasks into color-coded projects, goals, and areas of focus.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateCategory}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Category</span>
        </button>
      </div>

      {/* Category Content */}
      {isLoadingCategories ? (
        <LoadingSpinner label="Loading categories..." className="py-20" />
      ) : categoriesError ? (
        <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-4">
          <Notification type="error" message={categoriesError} />
          <button
            type="button"
            onClick={() => onRefreshCategories()}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
          >
            Try Again
          </button>
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Create custom color-coded categories like Work, Study, or Personal to group related tasks and filter faster."
          actionLabel="Create First Category"
          onAction={onOpenCreateCategory}
        />
      ) : (
        <CategoryList
          categories={categories}
          onEditCategory={onEditCategory}
          onDeleteCategory={(cat) => setDeletingCategory(cat)}
          onSelectCategory={(id) => navigate(`/tasks?category=${id}`)}
        />
      )}

      {/* Safe Deletion Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingCategory)}
        title="Delete Category"
        message={
          deletingCategory
            ? `Delete "${deletingCategory.name}"? Any tasks currently assigned to this category will NOT be deleted—they will stay safe as uncategorized tasks.`
            : ''
        }
        confirmLabel="Delete Category"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingCategory(null)}
      />
    </div>
  );
}

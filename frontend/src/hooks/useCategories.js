import { useCallback, useEffect, useState } from 'react';
import categoryService from '../services/categoryService';
import { getApiErrorMessage } from '../utils/errorUtils';

/**
 * Manages user category state, CRUD operations, loading state, and backend sync.
 */
export function useCategories({ onNotify, onCategoryChanged } = {}) {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCategories = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true);
    }
    setError('');

    try {
      const data = await categoryService.getCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load categories. Please try again.'));
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const createCategory = useCallback(
    async (payload) => {
      const created = await categoryService.createCategory(payload);
      await fetchCategories({ silent: true });
      if (onNotify) {
        onNotify('success', `Category "${created.name}" created successfully.`);
      }
      return created;
    },
    [fetchCategories, onNotify],
  );

  const updateCategory = useCallback(
    async (categoryId, payload) => {
      const updated = await categoryService.updateCategory(categoryId, payload);
      await fetchCategories({ silent: true });
      if (onCategoryChanged) {
        await onCategoryChanged();
      }
      if (onNotify) {
        onNotify('success', `Category "${updated.name}" updated successfully.`);
      }
      return updated;
    },
    [fetchCategories, onCategoryChanged, onNotify],
  );

  const deleteCategory = useCallback(
    async (categoryId) => {
      try {
        await categoryService.deleteCategory(categoryId);
        await fetchCategories({ silent: true });
        if (onCategoryChanged) {
          await onCategoryChanged();
        }
        if (onNotify) {
          onNotify('success', 'Category deleted. Assigned tasks were kept safe.');
        }
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to delete category.');
        if (onNotify) {
          onNotify('error', msg);
        }
        throw err;
      }
    },
    [fetchCategories, onCategoryChanged, onNotify],
  );

  return {
    categories,
    isLoading,
    error,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}

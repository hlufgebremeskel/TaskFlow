import { useCallback, useEffect, useRef, useState } from 'react';
import taskService from '../services/taskService';
import { getTodayDateKey } from '../utils/dateUtils';
import { getApiErrorMessage } from '../utils/errorUtils';

const DEFAULT_META = {
  total: 0,
  page: 1,
  limit: 12,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

/**
 * Fetches paginated, filtered, searched, and sorted tasks directly from GET /api/tasks
 * with race-condition protection and automatic page clamping when totals shrink.
 */
export function usePaginatedTasks({
  page = 1,
  limit = 12,
  status = 'ALL',
  priority = 'ALL',
  deadline = 'ALL',
  categoryId = 'ALL',
  search = '',
  sortBy = 'CREATED_DESC',
  syncTrigger,
  onPageClamp,
}) {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ ...DEFAULT_META, limit });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);

  const loadTasks = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError('');

    try {
      const result = await taskService.getTasks({
        page,
        limit,
        status,
        priority,
        deadline,
        categoryId,
        search,
        sortBy,
        clientDate: getTodayDateKey(),
      });

      if (requestId !== requestIdRef.current) {
        return;
      }

      const nextMeta = result?.meta || { ...DEFAULT_META, page, limit };
      if (nextMeta.totalPages > 0 && page > nextMeta.totalPages && onPageClamp) {
        onPageClamp(nextMeta.totalPages);
        return;
      }

      setData(Array.isArray(result?.data) ? result.data : []);
      setMeta(nextMeta);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(getApiErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    page,
    limit,
    status,
    priority,
    deadline,
    categoryId,
    search,
    sortBy,
    onPageClamp,
  ]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, syncTrigger]);

  return {
    tasks: data,
    meta,
    isLoading,
    error,
    reload: loadTasks,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import dashboardService from '../services/dashboardService';
import { getApiErrorMessage } from '../utils/errorUtils';

const DEFAULT_STATS = {
  total: 0,
  completed: 0,
  pending: 0,
  inProgress: 0,
  overdue: 0,
  dueToday: 0,
  upcoming: 0,
  completionPercentage: 0,
};

/**
 * Fetches authenticated user dashboard statistics from GET /api/dashboard/stats
 * and keeps counts synchronized whenever tasks mutate.
 */
export function useDashboardStats({ syncTrigger } = {}) {
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const loadStats = useCallback(async ({ silent = false } = {}) => {
    const requestId = ++requestIdRef.current;
    if (!silent) {
      setIsLoading(true);
    }
    setError('');

    try {
      const data = await dashboardService.getStats();
      if (requestId !== requestIdRef.current) return;

      setStats({
        total: Number(data?.total ?? 0),
        completed: Number(data?.completed ?? 0),
        pending: Number(data?.pending ?? 0),
        inProgress: Number(data?.inProgress ?? 0),
        overdue: Number(data?.overdue ?? 0),
        dueToday: Number(data?.dueToday ?? 0),
        upcoming: Number(data?.upcoming ?? 0),
        completionPercentage: Number(data?.completionPercentage ?? 0),
      });
      hasLoadedOnceRef.current = true;
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        getApiErrorMessage(err, 'Failed to load dashboard statistics.'),
      );
    } finally {
      if (requestId === requestIdRef.current && !silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadStats({ silent: hasLoadedOnceRef.current });
  }, [loadStats, syncTrigger]);

  return {
    stats,
    isLoading,
    error,
    reload: () => loadStats({ silent: false }),
  };
}

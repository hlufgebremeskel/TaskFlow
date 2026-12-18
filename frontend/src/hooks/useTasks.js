import { useCallback, useEffect, useRef, useState } from 'react';
import taskService from '../services/taskService';
import { getApiErrorMessage } from '../utils/errorUtils';

const DEFAULT_META = {
  total: 0,
  page: 1,
  limit: 100,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

/**
 * Manages backend task state, CRUD mutations, loading flags, error states, and notifications.
 */
export function useTasks() {
  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState(DEFAULT_META);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notification, setNotification] = useState(null);
  const [togglingTaskId, setTogglingTaskId] = useState(null);
  const currentQueryRef = useRef({ page: 1, limit: 100 });
  const notificationTimerRef = useRef(null);

  const showNotification = useCallback((type, message) => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setNotification({ type, message });
    notificationTimerRef.current = setTimeout(() => {
      setNotification(null);
    }, 4000);
  }, []);

  const clearNotification = useCallback(() => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setNotification(null);
  }, []);

  useEffect(() => {
    return () => {
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
      }
    };
  }, []);

  const fetchTasks = useCallback(async (params, { silent = false } = {}) => {
    const query = params ? { ...currentQueryRef.current, ...params } : currentQueryRef.current;
    currentQueryRef.current = query;
    if (!silent) {
      setIsLoading(true);
    }
    setError('');

    try {
      const result = await taskService.getTasks(query);
      setTasks(Array.isArray(result?.data) ? result.data : []);
      setMeta(result?.meta || DEFAULT_META);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load tasks. Please try again.'));
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchTasks({ page: 1, limit: 100 });
  }, [fetchTasks]);

  const createTask = useCallback(
    async (payload) => {
      const created = await taskService.createTask(payload);
      await fetchTasks();
      showNotification('success', 'Task created successfully.');
      return created;
    },
    [fetchTasks, showNotification],
  );

  const updateTask = useCallback(
    async (taskId, payload) => {
      const updated = await taskService.updateTask(taskId, payload);
      await fetchTasks();
      showNotification('success', 'Task updated successfully.');
      return updated;
    },
    [fetchTasks, showNotification],
  );

  const toggleTaskCompletion = useCallback(
    async (taskId) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target || togglingTaskId) return;

      setTogglingTaskId(taskId);
      try {
        const wasCompleted = target.status === 'COMPLETED';
        if (wasCompleted) {
          await taskService.reopenTask(taskId);
          showNotification('info', 'Task reopened and moved back to pending.');
        } else {
          await taskService.completeTask(taskId);
          showNotification('success', 'Task marked as completed!');
        }
        await fetchTasks();
      } catch (err) {
        showNotification(
          'error',
          getApiErrorMessage(err, 'Unable to update task status.'),
        );
      } finally {
        setTogglingTaskId(null);
      }
    },
    [tasks, togglingTaskId, fetchTasks, showNotification],
  );

  const deleteTask = useCallback(
    async (taskId) => {
      try {
        await taskService.deleteTask(taskId);
        await fetchTasks();
        showNotification('success', 'Task deleted permanently.');
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to delete task.');
        showNotification('error', msg);
        throw err;
      }
    },
    [fetchTasks, showNotification],
  );

  return {
    tasks,
    meta,
    isLoading,
    error,
    notification,
    showNotification,
    clearNotification,
    togglingTaskId,
    fetchTasks,
    createTask,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
  };
}

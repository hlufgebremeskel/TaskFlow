import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  Loader2,
  X,
} from 'lucide-react';
import Notification from '../common/Notification';
import {
  addDaysToDateKey,
  extractDateKey,
  getTodayDateKey,
} from '../../utils/dateUtils';
import { getApiErrorMessage } from '../../utils/errorUtils';

const PRIORITY_OPTIONS = [
  {
    value: 'LOW',
    label: 'Low',
    icon: ArrowDown,
    activeClass: 'bg-emerald-50 border-emerald-400 text-emerald-700 ring-2 ring-emerald-500/20',
    idleClass: 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100',
  },
  {
    value: 'MEDIUM',
    label: 'Medium',
    icon: AlertTriangle,
    activeClass: 'bg-amber-50 border-amber-400 text-amber-700 ring-2 ring-amber-500/20',
    idleClass: 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100',
  },
  {
    value: 'HIGH',
    label: 'High',
    icon: AlertCircle,
    activeClass: 'bg-red-50 border-red-400 text-red-700 ring-2 ring-red-500/20',
    idleClass: 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100',
  },
];

/**
 * Modal form for creating and updating tasks with interactive priority & deadline controls.
 */
export default function TaskModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  categories = [],
}) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
    status: 'PENDING',
    categoryId: '',
    dueDate: '',
  });

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title || '',
        description: initialData.description || '',
        priority: initialData.priority || 'MEDIUM',
        status: initialData.status || 'PENDING',
        categoryId: initialData.categoryId || '',
        dueDate: extractDateKey(initialData.dueDate) || '',
      });
    } else {
      setFormData({
        title: '',
        description: '',
        priority: 'MEDIUM',
        status: 'PENDING',
        categoryId: '',
        dueDate: '',
      });
    }
    setErrors({});
    setApiError('');
    setIsSubmitting(false);
  }, [initialData, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const todayKey = getTodayDateKey();
  const duePresets = [
    { label: 'Today', value: todayKey },
    { label: 'Tomorrow', value: addDaysToDateKey(todayKey, 1) },
    { label: '+1 Week', value: addDaysToDateKey(todayKey, 7) },
  ];

  const validate = () => {
    const errs = {};
    const trimmedTitle = formData.title.trim();

    if (!trimmedTitle) {
      errs.title = 'Task title is required.';
    } else if (trimmedTitle.length > 200) {
      errs.title = 'Task title must not exceed 200 characters.';
    }

    if (formData.description && formData.description.length > 5000) {
      errs.description = 'Description must not exceed 5000 characters.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setApiError('');

    try {
      await onSave({
        title: formData.title.trim(),
        description: formData.description.trim()
          ? formData.description.trim()
          : null,
        priority: formData.priority,
        status: formData.status,
        dueDate: formData.dueDate ? formData.dueDate : null,
        categoryId: formData.categoryId ? formData.categoryId : null,
      });
    } catch (error) {
      setApiError(
        getApiErrorMessage(error, 'Failed to save task. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={() => !isSubmitting && onClose()}
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-6 z-10 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 id="task-modal-title" className="text-base font-bold text-slate-900">
            {initialData ? 'Edit Task' : 'Create New Task'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close task modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {apiError && (
            <Notification
              type="error"
              message={apiError}
              onClose={() => setApiError('')}
            />
          )}

          {/* Title Field */}
          <div>
            <label
              htmlFor="task-title-input"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="task-title-input"
              type="text"
              placeholder="e.g. Implement authentication middleware"
              value={formData.title}
              disabled={isSubmitting}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (errors.title) setErrors({ ...errors, title: null });
              }}
              className={`w-full px-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:ring-2 transition-all ${
                errors.title
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-200 focus:ring-indigo-500/20 focus:border-indigo-500'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-500 font-medium">{errors.title}</p>
            )}
          </div>

          {/* Description Field */}
          <div>
            <label
              htmlFor="task-description-input"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Description <span className="text-slate-400 font-normal lowercase">(optional)</span>
            </label>
            <textarea
              id="task-description-input"
              rows={3}
              placeholder="Add additional context, acceptance criteria, or checklist..."
              value={formData.description}
              disabled={isSubmitting}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value });
                if (errors.description) setErrors({ ...errors, description: null });
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-500 font-medium">{errors.description}</p>
            )}
          </div>

          {/* Priority Pill Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Priority
            </span>
            <div
              role="radiogroup"
              aria-label="Task priority"
              className="grid grid-cols-3 gap-2.5"
            >
              {PRIORITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = formData.priority === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isSubmitting}
                    onClick={() => setFormData({ ...formData, priority: opt.value })}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                      isSelected ? opt.activeClass : opt.idleClass
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row: Status & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-status-select"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Status
              </label>
              <select
                id="task-status-select"
                value={formData.status}
                disabled={isSubmitting}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              >
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-category-select"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Category
              </label>
              <select
                id="task-category-select"
                value={formData.categoryId}
                disabled={isSubmitting}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              >
                <option value="">No Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Due Date & Quick Deadline Shortcuts */}
          <div>
            <label
              htmlFor="task-duedate-input"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Due Date
            </label>
            <input
              id="task-duedate-input"
              type="date"
              value={formData.dueDate}
              disabled={isSubmitting}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              {duePresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setFormData({ ...formData, dueDate: preset.value })}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                    formData.dueDate === preset.value
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              {formData.dueDate && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setFormData({ ...formData, dueDate: '' })}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                >
                  Clear date
                </button>
              )}
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-sm transition-colors disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : initialData
                  ? 'Update Task'
                  : 'Create Task'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

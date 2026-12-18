import React, { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import Notification from '../common/Notification';
import { normalizeHexColor } from '../../utils/colorUtils';
import { getApiErrorMessage } from '../../utils/errorUtils';

const PRESET_COLORS = [
  { label: 'Indigo', hex: '#4f46e5' },
  { label: 'Blue', hex: '#2563eb' },
  { label: 'Cyan', hex: '#0891b2' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Amber', hex: '#d97706' },
  { label: 'Rose', hex: '#e11d48' },
  { label: 'Violet', hex: '#7c3aed' },
  { label: 'Slate', hex: '#475569' },
];

/**
 * CategoryModal form for creating and renaming/recoloring categories.
 */
export default function CategoryModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#4f46e5');
  const [error, setError] = useState('');
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setColor(normalizeHexColor(initialData.color, '#4f46e5'));
    } else {
      setName('');
      setColor('#4f46e5');
    }
    setError('');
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

  const validate = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Category name is required.');
      return false;
    }
    if (trimmed.length > 80) {
      setError('Category name must not exceed 80 characters.');
      return false;
    }
    if (!/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(color.trim())) {
      setError('Color must be a valid hex code (e.g. #4f46e5).');
      return false;
    }
    setError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setApiError('');

    try {
      await onSave({
        name: name.trim(),
        color: normalizeHexColor(color, '#4f46e5'),
      });
    } catch (err) {
      setApiError(
        getApiErrorMessage(err, 'Failed to save category. Please try again.'),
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
        aria-labelledby="category-modal-title"
        className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 z-10"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 id="category-modal-title" className="text-base font-bold text-slate-900">
            {initialData ? 'Edit Category' : 'Create Category'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close category modal"
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
          {apiError && (
            <Notification
              type="error"
              message={apiError}
              onClose={() => setApiError('')}
            />
          )}

          <div>
            <label
              htmlFor="category-name-input"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Category Name <span className="text-red-500">*</span>
            </label>
            <input
              id="category-name-input"
              type="text"
              placeholder="e.g. Work, Study, Personal, Health"
              value={name}
              disabled={isSubmitting}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              className={`w-full px-3.5 py-2.5 text-sm bg-slate-50 border rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:ring-2 transition-all ${
                error
                  ? 'border-red-400 focus:ring-red-400/20'
                  : 'border-slate-200 focus:ring-indigo-500/20 focus:border-indigo-500'
              }`}
            />
            {error && <p className="mt-1 text-xs text-red-500 font-medium">{error}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Color Theme
              </span>
              <span className="text-[11px] font-mono text-slate-500 uppercase">
                {color}
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {PRESET_COLORS.map((c) => {
                const isSelected = normalizeHexColor(color) === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setColor(c.hex)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-white transition-transform focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-600 ${
                      isSelected ? 'scale-110 ring-2 ring-offset-2 ring-indigo-600' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                    aria-label={`Select ${c.label} color`}
                  >
                    {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                  </button>
                );
              })}

              <label
                htmlFor="category-custom-color"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer transition-colors"
                title="Pick a custom hex color"
              >
                <input
                  id="category-custom-color"
                  type="color"
                  value={normalizeHexColor(color, '#4f46e5')}
                  disabled={isSubmitting}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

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
                  ? 'Update Category'
                  : 'Create Category'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

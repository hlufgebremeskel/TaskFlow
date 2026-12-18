import React from 'react';
import { ArrowUpRight, Edit3, Folder, Trash2 } from 'lucide-react';
import { getCategoryColorStyles } from '../../utils/colorUtils';

/**
 * CategoryList component.
 * Displays user categories with color indicators, task counts, and edit/delete actions.
 */
export default function CategoryList({
  categories = [],
  onEditCategory,
  onDeleteCategory,
  onSelectCategory,
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {categories.map((cat) => {
        const count = cat.taskCount ?? 0;
        const { hex, pillStyle } = getCategoryColorStyles(cat.color);

        return (
          <div
            key={cat.id}
            className="group bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onSelectCategory && onSelectCategory(cat.id)}
                className="flex items-center gap-3.5 text-left flex-1 min-w-0 focus:outline-none group/btn"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm transition-transform group-hover/btn:scale-105"
                  style={{ backgroundColor: hex }}
                >
                  <Folder className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate group-hover/btn:text-indigo-600 transition-colors">
                    {cat.name}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {count === 1 ? '1 task assigned' : `${count} tasks assigned`}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditCategory && onEditCategory(cat)}
                  className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors"
                  title="Edit Category"
                  aria-label={`Edit category ${cat.name}`}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCategory && onDeleteCategory(cat)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  title="Delete Category"
                  aria-label={`Delete category ${cat.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border"
                style={pillStyle}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: hex }}
                />
                <span className="uppercase">{hex}</span>
              </span>

              <button
                type="button"
                onClick={() => onSelectCategory && onSelectCategory(cat.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <span>View tasks</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

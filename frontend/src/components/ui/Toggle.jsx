import React from 'react';
import { cn } from '../../utils/cn';

export function Toggle({ label, description, checked, onChange, icon: Icon }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        'w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all duration-150',
        checked
          ? 'bg-soft-lavender/70 border-royal-300 text-navy-900'
          : 'bg-white/80 border-royal-100 text-navy-600 hover:border-royal-200'
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {Icon && (
          <div
            className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
              checked ? 'bg-royal-500 text-white' : 'bg-slate-100 text-navy-400'
            )}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold text-navy-900">{label}</p>
          {description && <p className="text-[11px] text-navy-500 mt-0.5">{description}</p>}
        </div>
      </div>
      <span
        className={cn(
          'w-10 h-[22px] rounded-full p-0.5 transition-colors duration-200 shrink-0 flex items-center',
          checked ? 'bg-royal-500 justify-end shadow-sm' : 'bg-slate-200 justify-start'
        )}
      >
        <span className="w-[18px] h-[18px] rounded-full bg-white shadow-sm block" />
      </span>
    </button>
  );
}

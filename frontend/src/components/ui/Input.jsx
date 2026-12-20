import React from 'react';
import { cn } from '../../utils/cn';

export function Input({
  label,
  error,
  hint,
  icon: Icon,
  className,
  inputClassName,
  required,
  ...props
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label className="block text-xs font-semibold text-navy-700 tracking-wide">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="w-4 h-4 text-navy-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        <input
          className={cn(
            'w-full rounded-xl border border-royal-100 bg-white/90 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-400/70 shadow-sm transition-all duration-150 focus:outline-none focus:border-royal-400 focus:ring-2 focus:ring-royal-400/20 disabled:opacity-60 disabled:bg-slate-50',
            Icon && 'pl-10',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200',
            inputClassName
          )}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-xs text-navy-400">{hint}</p>}
    </div>
  );
}

export function Textarea({ label, error, hint, className, required, rows = 3, ...props }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label className="block text-xs font-semibold text-navy-700 tracking-wide">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <textarea
        rows={rows}
        className={cn(
          'w-full rounded-xl border border-royal-100 bg-white/90 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-400/70 shadow-sm transition-all duration-150 focus:outline-none focus:border-royal-400 focus:ring-2 focus:ring-royal-400/20 resize-none',
          error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
        )}
        {...props}
      />
      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-xs text-navy-400">{hint}</p>}
    </div>
  );
}

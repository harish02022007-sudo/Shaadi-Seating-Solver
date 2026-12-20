import React from 'react';
import { cn } from '../../utils/cn';

const VARIANTS = {
  neutral: 'bg-white/5 text-[#D8DDEC] border-white/15',
  royal: 'bg-royal-500/20 text-[#D4C8FF] border-royal-300/35',
  gold: 'bg-champagne-400/15 text-[#F4DC9B] border-champagne-300/40',
  success: 'bg-emerald-500/15 text-[#6EE7B7] border-emerald-400/35',
  warning: 'bg-amber-500/15 text-[#FCD34D] border-amber-400/35',
  danger: 'bg-rose-500/15 text-[#FDA4AF] border-rose-400/35',
  info: 'bg-sky-500/15 text-[#7DD3FC] border-sky-400/35',
  dark: 'bg-[#090D1D] text-champagne-200 border-champagne-400/40',
};

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  icon: Icon,
  className,
  size = 'sm',
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        VARIANTS[variant],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full',
            variant === 'success' && 'bg-emerald-500',
            variant === 'warning' && 'bg-amber-500',
            variant === 'danger' && 'bg-rose-500',
            variant === 'info' && 'bg-sky-500',
            variant === 'royal' && 'bg-royal-500',
            variant === 'gold' && 'bg-champagne-500',
            variant === 'neutral' && 'bg-navy-400',
            variant === 'dark' && 'bg-champagne-400'
          )}
        />
      )}
      {Icon && <Icon className="w-3 h-3 shrink-0" />}
      {children}
    </span>
  );
}

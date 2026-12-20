import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

export function Card({
  children,
  className,
  hover = false,
  gradientBorder = false,
  glass = false,
  dark = false,
  padding = 'p-5 sm:p-6',
  ...props
}) {
  const baseClass = cn(
    'rounded-2xl transition-all duration-200 relative overflow-hidden',
    dark
      ? 'bg-navy-gradient text-warm-ivory border border-champagne-400/30 shadow-nav'
      : gradientBorder
      ? 'gradient-border'
      : glass
      ? 'glass-surface'
      : 'bg-[#10162B]/90 border border-champagne-400/20 shadow-nav',
    hover && 'hover:shadow-card-hover hover:-translate-y-0.5 hover:border-champagne-300/45',
    padding,
    className
  );

  if (hover) {
    return (
      <motion.div
        className={baseClass}
        transition={{ duration: 0.2 }}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div className={baseClass} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className, icon: Icon }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 mb-5', className)}>
      <div className="flex items-start gap-3 min-w-0">
        {Icon && (
          <div className="w-9 h-9 rounded-xl bg-soft-lavender border border-royal-200/60 flex items-center justify-center shrink-0 text-royal-600 mt-0.5">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-bold text-navy-900 tracking-tight truncate">{title}</h3>
          {subtitle && <p className="text-xs text-navy-500 mt-0.5 leading-relaxed">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

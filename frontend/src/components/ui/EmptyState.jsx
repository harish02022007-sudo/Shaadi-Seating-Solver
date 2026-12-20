import React from 'react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-2xl border border-dashed border-royal-200/80 bg-soft-lavender/25">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-white shadow-card border border-royal-100 flex items-center justify-center text-royal-500 mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="font-serif text-lg font-semibold text-navy-900">{title}</h3>
      <p className="text-sm text-navy-500 max-w-sm mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-5" size="sm" icon={actionIcon} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

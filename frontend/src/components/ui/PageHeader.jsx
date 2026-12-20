import React from 'react';
import { motion } from 'framer-motion';

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6"
    >
      <div>
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-champagne-700 mb-1.5 flex items-center gap-2">
            <span className="w-6 h-px bg-gradient-to-r from-champagne-500 to-royal-500 inline-block" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-serif text-[28px] sm:text-[34px] font-semibold text-navy-900 tracking-tight leading-[1.12]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-navy-500 mt-1 max-w-2xl leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </motion.div>
  );
}

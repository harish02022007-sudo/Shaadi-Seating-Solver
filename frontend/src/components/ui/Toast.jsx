import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';
import { cn } from '../../utils/cn';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const STYLES = {
  success: 'bg-[#0E1826]/95 border-emerald-400/45 text-emerald-200 shadow-nav backdrop-blur-md',
  error: 'bg-[#1D101B]/95 border-rose-400/45 text-rose-200 shadow-nav backdrop-blur-md',
  warning: 'bg-[#1C170D]/95 border-amber-400/45 text-amber-200 shadow-nav backdrop-blur-md',
  info: 'bg-[#10152B]/95 border-champagne-400/45 text-warm-ivory shadow-nav backdrop-blur-md',
};

export function ToastContainer({ toasts, onDismiss }) {
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] || Info;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 30, scale: 0.95 }}
              transition={{ duration: 0.22 }}
              className={cn(
                'pointer-events-auto rounded-2xl border px-4 py-3 flex items-start gap-3',
                STYLES[toast.type] || STYLES.info
              )}
            >
              <Icon className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                {toast.title && <p className="text-xs font-bold leading-snug">{toast.title}</p>}
                {toast.message && <p className="text-xs opacity-85 mt-0.5 leading-snug">{toast.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="opacity-60 hover:opacity-100 transition-opacity p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

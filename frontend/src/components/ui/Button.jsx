import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:
    'bg-royal-gradient text-white shadow-glow hover:shadow-lg hover:brightness-110 border border-royal-300/35',
  gold:
    'bg-gold-gradient text-navy-950 shadow-gold-glow hover:brightness-105 border border-champagne-300/50 font-bold',
  secondary:
    'bg-[#151B34] text-[#F6F1E7] border border-champagne-400/30 hover:border-champagne-300/60 hover:bg-[#1D2547] shadow-sm',
  dark:
    'bg-navy-gradient text-champagne-100 border border-champagne-400/35 hover:brightness-115 shadow-sm',
  ghost:
    'bg-transparent text-[#C7CDE0] hover:bg-white/10 hover:text-white',
  danger:
    'bg-gradient-to-b from-[#C8325B] to-[#9E1F43] text-white hover:brightness-110 shadow-sm border border-rose-400/35',
};

const SIZES = {
  xs: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
  sm: 'px-3.5 py-2 text-xs font-semibold rounded-xl gap-1.5',
  md: 'px-4 py-2.5 text-sm font-semibold rounded-xl gap-2',
  lg: 'px-6 py-3 text-sm font-semibold rounded-2xl gap-2.5',
  icon: 'p-2.5 rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  icon: Icon,
  iconRight: IconRight,
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) {
  return (
    <motion.button
      type={type}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.15 }}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-royal-400/50 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {Icon && <Icon className={cn(size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4', 'shrink-0')} />}
      {children}
      {IconRight && <IconRight className={cn(size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4', 'shrink-0')} />}
    </motion.button>
  );
}

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  HeartHandshake,
  Armchair,
  Sparkles,
  Map,
  CalendarCheck2,
  BarChart3,
  Settings,
  X,
  Crown,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useApp } from '../../context/AppContext';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Main' },
  { id: 'guests', label: 'Guest Management', icon: Users, group: 'Planning' },
  { id: 'families', label: 'Family Groups', icon: HeartHandshake, group: 'Planning' },
  { id: 'tables', label: 'Table Management', icon: Armchair, group: 'Planning' },
  { id: 'optimizer', label: 'Seating Optimizer', icon: Sparkles, group: 'Intelligence', badge: 'CP-SAT' },
  { id: 'floorplan', label: 'Wedding Floor Plan', icon: Map, group: 'Intelligence' },
  { id: 'rsvp', label: 'RSVP Management', icon: CalendarCheck2, group: 'Operations' },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3, group: 'Operations' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' },
];

function SidebarContent({ onNavigate, onCloseMobile }) {
  const { activePage, setActivePage, stats, apiStatus, apiInfo, reconnectBackend } = useApp();

  const handleSelect = (id) => {
    setActivePage(id);
    onNavigate?.(id);
    onCloseMobile?.();
  };

  const groups = ['Main', 'Planning', 'Intelligence', 'Operations', 'System'];

  return (
    <div className="h-full flex flex-col bg-navy-gradient text-warm-ivory relative overflow-hidden border-r border-champagne-400/20">
      {/* Subtle geometric lattice + warm illumination */}
      <div className="absolute inset-0 geometric-pattern opacity-40 pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-champagne-400/80 to-transparent pointer-events-none" />
      <div className="absolute -top-24 -left-16 w-60 h-60 rounded-full bg-royal-500/25 blur-3xl pointer-events-none" />
      <div className="absolute bottom-14 -right-20 w-56 h-56 rounded-full bg-champagne-400/[0.14] blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="px-5 pt-6 pb-5 flex items-center justify-between relative z-10 border-b border-champagne-400/15">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-3 text-left group"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-champagne-300 via-royal-400 to-champagne-500 p-[1.5px] shadow-gold-glow shrink-0">
            <div className="w-full h-full rounded-[14px] bg-navy-950 flex items-center justify-center">
              <Crown className="w-5 h-5 text-champagne-300 group-hover:scale-105 transition-transform" />
            </div>
          </div>
          <div className="min-w-0">
            <p className="font-serif text-[18px] font-semibold leading-none tracking-tight text-warm-ivory">
              Shaadi <span className="gold-text">Solver</span>
            </p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-champagne-200/70 mt-1.5 font-semibold">
              Royal Atelier
            </p>
          </div>
        </button>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 relative z-10">
        {groups.map((groupName) => {
          const items = NAV_ITEMS.filter((i) => i.group === groupName);
          return (
            <div key={groupName}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400/75">
                {groupName}
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 relative group',
                        active
                          ? 'text-white bg-gradient-to-r from-royal-500/90 via-royal-600/80 to-champagne-600/25 shadow-glow border border-champagne-300/30'
                          : 'text-slate-300/90 hover:text-white hover:bg-white/[0.07] border border-transparent'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeNavPill"
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-champagne-400"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        />
                      )}
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition-transform duration-200',
                          active ? 'text-champagne-300' : 'text-slate-400 group-hover:text-royal-200'
                        )}
                      />
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md',
                            active
                              ? 'bg-champagne-400/25 text-champagne-200 border border-champagne-300/30'
                              : 'bg-royal-500/20 text-royal-200 border border-royal-400/20'
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                      {item.id === 'rsvp' && stats.pendingGuests > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 tabular-nums">
                          {stats.pendingGuests}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Event Readiness Widget */}
      <div className="p-4 relative z-10 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={() => handleSelect('floorplan')}
          className="w-full text-left rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 p-3.5 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-warm-ivory/90 group-hover:text-white">Seating Progress</span>
            <span className="font-bold text-champagne-300 tabular-nums">{stats.completionPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-royal-400 via-violet-glow to-champagne-400"
              initial={{ width: 0 }}
              animate={{ width: `${stats.completionPct}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
          <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-300/80">
            <span>{stats.assignedConfirmed} confirmed seated</span>
            <span>{stats.totalCapacity} seats</span>
          </div>
        </button>
        <button
          type="button"
          onClick={reconnectBackend}
          title="Click to check FastAPI backend connection"
          className="w-full mt-3 flex items-center justify-center gap-2 text-[10px] font-semibold tracking-wide text-slate-300/90 hover:text-white transition-colors"
        >
          <span
            className={cn(
              'w-2 h-2 rounded-full',
              apiStatus === 'connected'
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                : apiStatus === 'connecting'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-rose-400'
            )}
          />
          {apiStatus === 'connected'
            ? apiInfo?.dataBackend === 'dynamodb'
              ? 'AWS Live · DynamoDB'
              : 'FastAPI Connected'
            : apiStatus === 'connecting'
            ? 'Connecting API...'
            : 'Preview Mode (Click to retry)'}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen, onCloseMobile }) {
  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[268px] shrink-0 h-screen sticky top-0 shadow-nav z-30">
        <SidebarContent />
      </aside>

      {/* Mobile drawer sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative w-[272px] max-w-[85vw] h-full shadow-2xl z-10"
            >
              <SidebarContent onCloseMobile={onCloseMobile} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

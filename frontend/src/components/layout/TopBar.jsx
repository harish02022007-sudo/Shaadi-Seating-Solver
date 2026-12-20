import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Menu,
  Bell,
  CalendarDays,
  ChevronDown,
  Check,
  Plus,
  Sparkles,
  CheckCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, formatRelativeTime, getInitials } from '../../utils/helpers';
import { cn } from '../../utils/cn';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { useToast } from '../../context/ToastContext';
import { NAV_ITEMS } from './Sidebar';

export function TopBar({ onOpenMobileMenu }) {
  const {
    events,
    activeEvent,
    setActiveEventId,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    createEvent,
    activePage,
    setActivePage,
  } = useApp();
  const { showToast } = useToast();
  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);

  const [eventMenuOpen, setEventMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [eventFormError, setEventFormError] = useState('');
  const [eventForm, setEventForm] = useState({
    name: '',
    couple: '',
    date: '2027-04-18',
    venue: '',
    hallCapacity: '240',
  });

  const eventRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (eventRef.current && !eventRef.current.contains(e.target)) setEventMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleCreateEvent = (e) => {
    e.preventDefault();
    if (!eventForm.name.trim()) {
      setEventFormError('Please enter an event title.');
      return;
    }
    setEventFormError('');
    createEvent(eventForm);
    showToast({
      type: 'success',
      title: 'Wedding Event Created',
      message: `${eventForm.name} is now your active event.`,
    });
    setEventForm({ name: '', couple: '', date: '2027-04-18', venue: '', hallCapacity: '240' });
    setNewEventOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-20 glass-surface border-b border-champagne-300/40 px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        {/* Left: Mobile menu + Event Selector */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border border-royal-100 bg-white text-navy-700 hover:bg-soft-lavender transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative" ref={eventRef}>
            <button
              type="button"
              onClick={() => setEventMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 rounded-2xl bg-white/90 border border-royal-100 hover:border-royal-300 shadow-sm transition-all max-w-[240px] sm:max-w-[340px]"
            >
              <div className="w-8 h-8 rounded-xl bg-soft-lavender border border-royal-200/60 flex items-center justify-center text-royal-600 shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-royal-600 leading-none">
                  Active Wedding
                </p>
                <p className="text-xs sm:text-[13px] font-bold text-navy-900 truncate mt-0.5">
                  {activeEvent.name}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  'w-4 h-4 text-navy-400 shrink-0 transition-transform duration-200',
                  eventMenuOpen && 'rotate-180'
                )}
              />
            </button>

            <AnimatePresence>
              {eventMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute left-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-royal-100 shadow-2xl overflow-hidden z-40"
                >
                  <div className="px-4 py-2.5 bg-cream/70 border-b border-royal-100/70">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
                      Switch Wedding Event
                    </p>
                  </div>
                  <div className="p-1.5 max-h-64 overflow-y-auto">
                    {events.map((evt) => {
                      const isActive = evt.id === activeEvent.id;
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => {
                            setActiveEventId(evt.id);
                            setEventMenuOpen(false);
                            showToast({
                              type: 'info',
                              title: 'Event Switched',
                              message: `Now viewing ${evt.name}`,
                            });
                          }}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-colors',
                            isActive ? 'bg-soft-lavender text-royal-800' : 'hover:bg-cream text-navy-800'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{evt.name}</p>
                            <p className="text-[11px] text-navy-500 truncate mt-0.5">
                              {formatDate(evt.date)} · {evt.guests.length} guests
                            </p>
                          </div>
                          {isActive && <Check className="w-4 h-4 text-royal-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="p-2 border-t border-royal-100/70 bg-warm-ivory">
                    <button
                      type="button"
                      onClick={() => {
                        setEventMenuOpen(false);
                        setNewEventOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-royal-700 bg-soft-lavender hover:bg-royal-100 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create New Wedding Event
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {currentNav && (
            <div className="hidden xl:flex items-center gap-2 pl-2 ml-1 border-l border-royal-200/70 text-xs text-navy-500">
              <span>{currentNav.group}</span>
              <span className="text-champagne-500">/</span>
              <span className="font-semibold text-navy-900">{currentNav.label}</span>
            </div>
          )}
        </div>

        {/* Right: Quick Optimize + Notifications + Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            icon={Sparkles}
            className="hidden md:inline-flex"
            onClick={() => setActivePage('optimizer')}
          >
            Optimizer
          </Button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2.5 rounded-xl bg-white/90 border border-royal-100 text-navy-700 hover:border-royal-300 hover:bg-soft-lavender/60 transition-all shadow-sm"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-[18px] h-[18px] px-1 rounded-full bg-royal-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-warm-ivory shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-royal-100 shadow-2xl overflow-hidden z-40"
                >
                  <div className="px-4 py-3 bg-cream/70 border-b border-royal-100/70 flex items-center justify-between">
                    <span className="text-xs font-bold text-navy-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-semibold text-royal-600 hover:text-royal-800 inline-flex items-center gap-1"
                      >
                        <CheckCheck className="w-3 h-3" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-royal-50">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-navy-400">You&apos;re all caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className={cn(
                            'w-full text-left px-4 py-3 hover:bg-soft-lavender/40 transition-colors flex gap-3',
                            !n.read && 'bg-soft-lavender/25'
                          )}
                        >
                          <span
                            className={cn(
                              'w-2 h-2 rounded-full mt-1.5 shrink-0',
                              n.read
                                ? 'bg-slate-200'
                                : n.tone === 'warning'
                                ? 'bg-amber-500'
                                : n.tone === 'success'
                                ? 'bg-emerald-500'
                                : 'bg-royal-500'
                            )}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-navy-900 leading-snug">{n.title}</p>
                            <p className="text-[11px] text-navy-500 mt-0.5 leading-snug">{n.body}</p>
                            <p className="text-[10px] text-navy-400 mt-1">{formatRelativeTime(n.time)}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile */}
          <button
            type="button"
            onClick={() => setActivePage('settings')}
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-2xl bg-white/90 border border-royal-100 hover:border-royal-300 shadow-sm transition-all"
          >
            <div className="w-8 h-8 rounded-xl bg-navy-gradient text-champagne-300 text-xs font-bold flex items-center justify-center border border-champagne-400/30">
              {getInitials('Harish Kumar')}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-navy-900 leading-none">Harish Kumar</p>
              <p className="text-[10px] text-navy-500 mt-0.5 leading-none">Lead Planner</p>
            </div>
          </button>
        </div>
      </header>

      {/* Create Event Modal */}
      <Modal
        open={newEventOpen}
        onClose={() => setNewEventOpen(false)}
        title="Create Wedding Event"
        subtitle="Set up a new celebration with its own guests, families, and table layout."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setNewEventOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="create-event-form">
              Create Event
            </Button>
          </>
        }
      >
        <form id="create-event-form" onSubmit={handleCreateEvent} className="space-y-4">
          <Input
            label="Event Title"
            required
            placeholder="e.g., Priya & Karan Wedding Reception"
            value={eventForm.name}
            error={eventFormError}
            onChange={(e) => {
              setEventFormError('');
              setEventForm((f) => ({ ...f, name: e.target.value }));
            }}
          />
          <Input
            label="Couple Names"
            placeholder="e.g., Priya Verma & Karan Singh"
            value={eventForm.couple}
            onChange={(e) => setEventForm((f) => ({ ...f, couple: e.target.value }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Wedding Date"
              type="date"
              value={eventForm.date}
              onChange={(e) => setEventForm((f) => ({ ...f, date: e.target.value }))}
            />
            <Input
              label="Hall Capacity"
              type="number"
              min="10"
              max="1000"
              value={eventForm.hallCapacity}
              onChange={(e) => setEventForm((f) => ({ ...f, hallCapacity: e.target.value }))}
            />
          </div>
          <Input
            label="Venue"
            placeholder="e.g., Rambagh Palace Ballroom, Jaipur"
            value={eventForm.venue}
            onChange={(e) => setEventForm((f) => ({ ...f, venue: e.target.value }))}
          />
        </form>
      </Modal>
    </>
  );
}

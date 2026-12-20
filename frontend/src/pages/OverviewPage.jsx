import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  CheckCircle2,
  Clock,
  Armchair,
  Accessibility,
  Flame,
  Sparkles,
  CalendarHeart,
  MapPin,
  ArrowRight,
  AlertTriangle,
  UserCheck,
  HeartHandshake,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { daysUntil, formatDate, formatRelativeTime } from '../utils/helpers';

const RSVP_COLORS = {
  Confirmed: '#0F8A65',
  Pending: '#C79F4B',
  Declined: '#BE2E56',
};

const ACTIVITY_STYLES = {
  rsvp: { icon: UserCheck, cls: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  table: { icon: Armchair, cls: 'bg-sky-50 text-sky-600 border-sky-200' },
  conflict: { icon: AlertTriangle, cls: 'bg-rose-50 text-rose-600 border-rose-200' },
  family: { icon: HeartHandshake, cls: 'bg-soft-lavender text-royal-600 border-royal-200' },
  guest: { icon: Users, cls: 'bg-champagne-100 text-champagne-700 border-champagne-300' },
  default: { icon: Activity, cls: 'bg-slate-100 text-navy-600 border-slate-200' },
};

export function OverviewPage() {
  const { activeEvent, stats, setActivePage } = useApp();
  const countdown = daysUntil(activeEvent.date);

  const rsvpData = useMemo(
    () => [
      { name: 'Confirmed', value: stats.confirmedGuests },
      { name: 'Pending', value: stats.pendingGuests },
      { name: 'Declined', value: stats.declinedGuests },
    ].filter((d) => d.value > 0),
    [stats.confirmedGuests, stats.pendingGuests, stats.declinedGuests]
  );

  const familyDistribution = useMemo(() => {
    const counts = activeEvent.families.map((fam) => {
      const members = activeEvent.guests.filter((g) => g.familyId === fam.id && g.rsvpStatus !== 'declined');
      return {
        name: fam.name.replace(' Family', '').replace(' Relatives', ''),
        confirmed: members.filter((m) => m.rsvpStatus === 'confirmed').length,
        pending: members.filter((m) => m.rsvpStatus === 'pending').length,
      };
    });
    const unassignedFam = activeEvent.guests.filter((g) => !g.familyId && g.rsvpStatus !== 'declined');
    if (unassignedFam.length > 0) {
      counts.push({
        name: 'Individual',
        confirmed: unassignedFam.filter((m) => m.rsvpStatus === 'confirmed').length,
        pending: unassignedFam.filter((m) => m.rsvpStatus === 'pending').length,
      });
    }
    return counts;
  }, [activeEvent.families, activeEvent.guests]);

  const tableUtilization = useMemo(() => {
    return activeEvent.tables.slice(0, 8).map((tbl) => {
      const seated = activeEvent.guests.filter(
        (g) => g.assignedTableId === tbl.id && g.rsvpStatus !== 'declined'
      ).length;
      return {
        name: `T${tbl.number}`,
        label: tbl.name,
        seated,
        open: Math.max(0, tbl.capacity - seated),
        capacity: tbl.capacity,
      };
    });
  }, [activeEvent.tables, activeEvent.guests]);

  const kpis = [
    {
      label: 'Total Guests',
      value: stats.totalGuests,
      sub: `${stats.familyCount} family groups`,
      pct: stats.totalCapacity ? Math.min(100, Math.round((stats.totalGuests / stats.totalCapacity) * 100)) : 0,
      icon: Users,
      accent: 'from-royal-600 via-royal-400 to-champagne-400',
      bar: 'bg-royal-gradient',
      iconBg: 'bg-soft-lavender text-royal-700 border border-royal-200/80',
      onClick: () => setActivePage('guests'),
    },
    {
      label: 'Confirmed RSVPs',
      value: stats.confirmedGuests,
      sub: `${stats.totalGuests ? Math.round((stats.confirmedGuests / stats.totalGuests) * 100) : 0}% acceptance rate`,
      pct: stats.totalGuests ? Math.round((stats.confirmedGuests / stats.totalGuests) * 100) : 0,
      icon: CheckCircle2,
      accent: 'from-[#0F8A65] to-[#34C39A]',
      bar: 'bg-gradient-to-r from-[#0F8A65] to-[#34C39A]',
      iconBg: 'bg-[#E9F7F2] text-[#0D6B4F] border border-[#A7DFCB]',
      onClick: () => setActivePage('rsvp'),
    },
    {
      label: 'Pending RSVPs',
      value: stats.pendingGuests,
      sub: `${stats.declinedGuests} declined`,
      pct: stats.totalGuests ? Math.round((stats.pendingGuests / stats.totalGuests) * 100) : 0,
      icon: Clock,
      accent: 'from-champagne-600 via-champagne-400 to-[#F1DBA0]',
      bar: 'bg-gold-gradient',
      iconBg: 'bg-champagne-100 text-champagne-700 border border-champagne-300',
      onClick: () => setActivePage('rsvp'),
    },
    {
      label: 'Total Tables',
      value: stats.totalTables,
      sub: `${stats.availableSeats} open seats of ${stats.totalCapacity}`,
      pct: stats.totalCapacity ? Math.min(100, Math.round((stats.assignedGuests / stats.totalCapacity) * 100)) : 0,
      icon: Armchair,
      accent: 'from-[#9F7A33] via-royal-500 to-violet-glow',
      bar: 'bg-gradient-to-r from-champagne-500 to-royal-500',
      iconBg: 'bg-[#FBF3E2] text-[#7E5E24] border border-champagne-300',
      onClick: () => setActivePage('tables'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="relative rounded-3xl overflow-hidden bg-navy-gradient text-warm-ivory p-6 sm:p-9 shadow-nav border border-champagne-400/30"
      >
        {/* Architectural double-line gold frame inset */}
        <div className="pointer-events-none absolute inset-2.5 rounded-[1.15rem] border border-champagne-300/15" />
        <div className="absolute inset-0 geometric-pattern opacity-75 pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-champagne-300/85 to-transparent pointer-events-none" />
        <div className="absolute -top-28 -right-10 w-96 h-96 rounded-full bg-royal-500/30 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/4 w-80 h-80 rounded-full bg-champagne-400/20 blur-3xl pointer-events-none" />
        {/* Ornamental mandala watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="hidden sm:block absolute -right-12 -bottom-16 w-72 h-72 text-champagne-300/[0.09] pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        >
          <circle cx="110" cy="110" r="98" strokeDasharray="3 5" />
          <circle cx="110" cy="110" r="76" />
          <circle cx="110" cy="110" r="52" strokeDasharray="2 4" />
          <circle cx="110" cy="110" r="28" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <ellipse
              key={deg}
              cx="110"
              cy="46"
              rx="14"
              ry="34"
              transform={`rotate(${deg} 110 110)`}
            />
          ))}
        </svg>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge variant="dark" dot>
                {activeEvent.ceremonyType}
              </Badge>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-royal-500/25 text-royal-100 border border-royal-300/30">
                <Sparkles className="w-3 h-3 text-champagne-300" />
                OR-Tools CP-SAT Ready
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-[42px] font-semibold tracking-tight leading-[1.1] text-warm-ivory">
              {activeEvent.couple}
            </h1>
            <div className="w-24 h-[1.5px] bg-gradient-to-r from-champagne-300 via-royal-300 to-transparent mt-3.5" />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-sm text-slate-200/90">
              <span className="inline-flex items-center gap-1.5">
                <CalendarHeart className="w-4 h-4 text-champagne-300" />
                {formatDate(activeEvent.date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-royal-300" />
                {activeEvent.venue}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-5">
              <Button variant="gold" size="md" icon={Sparkles} onClick={() => setActivePage('optimizer')}>
                Open Seating Optimizer
              </Button>
              <Button
                variant="ghost"
                size="md"
                iconRight={ArrowRight}
                className="text-warm-ivory hover:bg-white/10 hover:text-white border border-white/15"
                onClick={() => setActivePage('floorplan')}
              >
                Explore Floor Plan
              </Button>
            </div>
          </div>

          {/* Right Countdown + Seating Completion Ring */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 shrink-0">
            <div className="rounded-2xl bg-white/[0.07] border border-white/[0.12] backdrop-blur-md px-5 py-4 min-w-[140px] text-center shadow-lg">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-champagne-300">
                Countdown
              </p>
              <p className="font-serif text-4xl font-semibold text-white mt-1 tabular-nums">
                {countdown !== null ? Math.max(0, countdown) : '—'}
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                {countdown === 1 ? 'day remaining' : 'days remaining'}
              </p>
            </div>

            <div className="rounded-2xl bg-white/[0.07] border border-white/[0.12] backdrop-blur-md px-5 py-4 min-w-[162px] flex items-center gap-3.5 shadow-lg">
              <div className="relative w-14 h-14 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="url(#heroRing)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={`${(stats.completionPct / 100) * 97.4} 97.4`}
                  />
                  <defs>
                    <linearGradient id="heroRing" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#A78BFA" />
                      <stop offset="100%" stopColor="#D6B56D" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white tabular-nums">
                  {stats.completionPct}%
                </span>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-royal-200">Seated</p>
                <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                  {stats.assignedConfirmed}/{stats.confirmedGuests}
                </p>
                <p className="text-[11px] text-slate-300">confirmed</p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.28 }}
              className="text-left group rounded-2xl bg-gradient-to-b from-white to-[#FDF9F2] border border-champagne-200/80 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 hover:border-champagne-300 transition-all p-5 relative overflow-hidden"
            >
              <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${kpi.accent}`} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-navy-500">{kpi.label}</p>
                  <p className="font-serif text-[34px] leading-tight font-semibold text-navy-900 mt-1 tracking-tight">
                    <AnimatedCounter value={kpi.value} />
                  </p>
                  <p className="text-xs text-navy-400 mt-1">{kpi.sub}</p>
                </div>
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${kpi.iconBg} group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3.5 h-1.5 w-full rounded-full bg-champagne-100/80 overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${kpi.bar}`} style={{ width: `${Math.max(6, kpi.pct)}%` }} />
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* Secondary Operational Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center gap-3.5" glass>
          <div className="w-10 h-10 rounded-xl bg-soft-lavender text-royal-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-navy-500 uppercase tracking-wider">Assigned Guests</p>
            <p className="text-lg font-bold text-navy-900 tabular-nums">
              {stats.assignedGuests}{' '}
              <span className="text-xs font-medium text-navy-400">
                ({stats.unassignedConfirmed} pending seat)
              </span>
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3.5" glass>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Accessibility className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-navy-500 uppercase tracking-wider">Wheelchair Needs</p>
            <p className="text-lg font-bold text-navy-900 tabular-nums">
              {stats.wheelchairGuests}{' '}
              <span className="text-xs font-medium text-emerald-600">
                · {stats.accessibleSeats} acc. seats
              </span>
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3.5" glass>
          <div className="w-10 h-10 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-navy-500 uppercase tracking-wider">Elderly &amp; Warm Wing</p>
            <p className="text-lg font-bold text-navy-900 tabular-nums">
              {stats.elderlyGuests}{' '}
              <span className="text-xs font-medium text-navy-400">
                · {stats.warmAreaTables} warm tables
              </span>
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3.5" glass>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-navy-500 uppercase tracking-wider">Conflict Rules</p>
            <p className="text-lg font-bold text-navy-900 tabular-nums">
              {stats.conflictCount}{' '}
              <span className="text-xs font-medium text-navy-400">active pairs</span>
            </p>
          </div>
        </Card>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Guest Distribution Bar Chart */}
        <Card className="lg:col-span-2" gradientBorder>
          <CardHeader
            icon={Users}
            title="Guest Distribution by Family Group"
            subtitle="Confirmed vs. pending active attendees across families"
            action={
              <Button variant="ghost" size="xs" onClick={() => setActivePage('families')}>
                Manage Families
              </Button>
            }
          />
          <div className="h-[260px] w-full">
            {familyDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-navy-400">
                Add family groups and guests to visualize distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={familyDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(229,193,106,0.12)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#C4BDD6', fontSize: 11, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#9C94B4', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="confirmed" name="Confirmed" stackId="a" fill="#5D40CC" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="pending" name="Pending" stackId="a" fill="#D8B567" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* RSVP Analytics Donut */}
        <Card>
          <CardHeader
            icon={CheckCircle2}
            title="RSVP Breakdown"
            subtitle="Live response status distribution"
          />
          <div className="h-[200px] w-full relative">
            {rsvpData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-navy-400">
                No guest responses yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rsvpData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {rsvpData.map((entry) => (
                      <Cell key={entry.name} fill={RSVP_COLORS[entry.name]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-navy-900 tabular-nums">{stats.totalGuests}</span>
              <span className="text-[11px] font-medium text-navy-400">Invited</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-royal-100/70">
            {[
              { label: 'Confirmed', count: stats.confirmedGuests, color: 'bg-emerald-500' },
              { label: 'Pending', count: stats.pendingGuests, color: 'bg-amber-500' },
              { label: 'Declined', count: stats.declinedGuests, color: 'bg-rose-500' },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-navy-500">
                  <span className={`w-2 h-2 rounded-full ${item.color}`} />
                  {item.label}
                </div>
                <p className="text-sm font-bold text-navy-900 mt-0.5 tabular-nums">{item.count}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Bottom Row: Seating Completion Chart + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader
            icon={Armchair}
            title="Table Capacity & Seating Completion"
            subtitle="Occupied seats vs. remaining capacity across tables"
            action={
              <Button variant="ghost" size="xs" onClick={() => setActivePage('tables')}>
                Edit Tables
              </Button>
            }
          />
          <div className="h-[230px] w-full">
            {tableUtilization.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-navy-400">
                Create tables to monitor seating capacity.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tableUtilization} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(229,193,106,0.12)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#C4BDD6', fontSize: 11, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#9C94B4', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        labelFormatter={(label, payload) => payload?.[0]?.payload?.label || label}
                      />
                    }
                  />
                  <Bar dataKey="seated" name="Seated" stackId="cap" fill="#7C5DF0" />
                  <Bar dataKey="open" name="Available Seats" stackId="cap" fill="#232B4B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={Activity}
            title="Recent Activity"
            subtitle="Live updates across guests, tables & RSVPs"
          />
          <div className="space-y-3 max-h-[240px] overflow-y-auto pr-1">
            {(activeEvent.activities || []).slice(0, 6).map((act) => {
              const style = ACTIVITY_STYLES[act.type] || ACTIVITY_STYLES.default;
              const Icon = style.icon;
              return (
                <div key={act.id} className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${style.cls}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-navy-800 leading-snug">{act.message}</p>
                    <p className="text-[11px] text-navy-400 mt-0.5">{formatRelativeTime(act.timestamp)}</p>
                  </div>
                </div>
              );
            })}
            {(activeEvent.activities || []).length === 0 && (
              <p className="text-xs text-navy-400 py-6 text-center">No recent activity recorded yet.</p>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}

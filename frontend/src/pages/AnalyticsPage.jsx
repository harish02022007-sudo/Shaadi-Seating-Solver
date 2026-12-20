import React, { useMemo } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Accessibility,
  HeartHandshake,
  Utensils,
  Armchair,
  Sparkles,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { downloadCsv } from '../utils/csv';

const DIET_COLORS = ['#5D40CC', '#C79F4B', '#0F8A65', '#0B749A', '#BE2E56'];

export function AnalyticsPage() {
  const { activeEvent, stats } = useApp();
  const { showToast } = useToast();

  const dietaryData = useMemo(() => {
    const map = {};
    activeEvent.guests
      .filter((g) => g.rsvpStatus !== 'declined')
      .forEach((g) => {
        const key = g.dietary || 'Unspecified';
        map[key] = (map[key] || 0) + 1;
      });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [activeEvent.guests]);

  const tableFillData = useMemo(
    () =>
      activeEvent.tables.map((t) => {
        const used = activeEvent.guests.filter(
          (g) => g.assignedTableId === t.id && g.rsvpStatus !== 'declined'
        ).length;
        return {
          name: `T${t.number}`,
          utilization: t.capacity ? Math.round((used / t.capacity) * 100) : 0,
        };
      }),
    [activeEvent.tables, activeEvent.guests]
  );

  const familyMap = useMemo(
    () => new Map(activeEvent.families.map((f) => [f.id, f.name])),
    [activeEvent.families]
  );
  const tableMap = useMemo(
    () => new Map(activeEvent.tables.map((t) => [t.id, t])),
    [activeEvent.tables]
  );

  const familyCohesion = useMemo(
    () =>
      activeEvent.families.map((fam) => {
        const seated = activeEvent.guests.filter(
          (g) => g.familyId === fam.id && g.rsvpStatus !== 'declined' && g.assignedTableId
        );
        const byTable = {};
        seated.forEach((g) => {
          byTable[g.assignedTableId] = (byTable[g.assignedTableId] || 0) + 1;
        });
        const maxTogether = Object.values(byTable).reduce((m, c) => Math.max(m, c), 0);
        const pct = seated.length > 0 ? Math.round((maxTogether / seated.length) * 100) : 0;
        return {
          id: fam.id,
          name: fam.name,
          color: fam.color,
          seated: seated.length,
          maxTogether,
          tablesUsed: Object.keys(byTable).length,
          pct,
        };
      }),
    [activeEvent.families, activeEvent.guests]
  );

  const unresolvedPrefs = useMemo(() => {
    const items = [];
    activeEvent.guests
      .filter((g) => g.rsvpStatus !== 'declined' && g.assignedTableId)
      .forEach((g) => {
        const tbl = tableMap.get(g.assignedTableId);
        if (!tbl) return;
        if ((g.isElderly || g.preferWarmArea) && !tbl.isWarmArea) {
          items.push({ guest: g.name, issue: `Prefers warm area, currently at ${tbl.name}` });
        }
        if (g.preferredZone && tbl.zone !== g.preferredZone) {
          items.push({ guest: g.name, issue: `Preferred zone '${g.preferredZone}', seated in '${tbl.zone}'` });
        }
      });
    return items;
  }, [activeEvent.guests, tableMap]);

  const prefSatisfactionPct = useMemo(() => {
    if (activeEvent.lastOptimization?.satisfactionPct !== undefined) {
      return activeEvent.lastOptimization.satisfactionPct;
    }
    const seatedWithPrefs = activeEvent.guests.filter(
      (g) => g.rsvpStatus !== 'declined' && g.assignedTableId && (g.isElderly || g.preferWarmArea || g.preferredZone)
    );
    if (seatedWithPrefs.length === 0) return 0;
    const met = seatedWithPrefs.filter((g) => {
      const tbl = tableMap.get(g.assignedTableId);
      if (!tbl) return false;
      const warmOk = !(g.isElderly || g.preferWarmArea) || tbl.isWarmArea;
      const zoneOk = !g.preferredZone || tbl.zone === g.preferredZone;
      return warmOk && zoneOk;
    }).length;
    return Math.round((met / seatedWithPrefs.length) * 100);
  }, [activeEvent.lastOptimization, activeEvent.guests, tableMap]);

  const handleExportSeatingChart = () => {
    const rows = [];
    activeEvent.tables.forEach((t) => {
      const occupants = activeEvent.guests.filter(
        (g) => g.assignedTableId === t.id && g.rsvpStatus !== 'declined'
      );
      if (occupants.length === 0) {
        rows.push([t.name, t.zone, t.capacity, '— Vacant —', '', '', '']);
      } else {
        occupants.forEach((g) => {
          rows.push([
            t.name,
            t.zone,
            t.capacity,
            g.name,
            familyMap.get(g.familyId) || 'Individual',
            g.dietary,
            g.wheelchairRequired ? 'Wheelchair' : g.isElderly ? 'Elderly' : 'Standard',
          ]);
        });
      }
    });
    downloadCsv(
      `shaadi-seating-chart-${activeEvent.id}.csv`,
      ['Table', 'Zone', 'Capacity', 'Guest Name', 'Family', 'Dietary', 'Accessibility'],
      rows
    );
    showToast({ type: 'success', title: 'Seating Chart Exported', message: `Downloaded ${rows.length} rows.` });
  };

  const handleExportGuestList = () => {
    const rows = activeEvent.guests.map((g) => [
      g.name,
      g.email,
      g.phone,
      familyMap.get(g.familyId) || '',
      g.side,
      g.rsvpStatus,
      g.dietary,
      g.wheelchairRequired ? 'Yes' : 'No',
      g.isElderly ? 'Yes' : 'No',
      tableMap.get(g.assignedTableId)?.name || 'Unassigned',
    ]);
    downloadCsv(
      `shaadi-guest-list-${activeEvent.id}.csv`,
      ['Name', 'Email', 'Phone', 'Family', 'Side', 'RSVP', 'Dietary', 'Wheelchair', 'Elderly', 'Table'],
      rows
    );
    showToast({ type: 'success', title: 'Guest List Exported', message: `Downloaded ${rows.length} guests.` });
  };

  const overallUtil = stats.totalCapacity
    ? Math.round((stats.assignedGuests / stats.totalCapacity) * 100)
    : 0;
  const accessUtil = stats.accessibleSeats
    ? Math.round((stats.wheelchairGuests / stats.accessibleSeats) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="hidden print:block pb-4 border-b border-navy-900/20">
        <h1 className="font-serif text-2xl font-bold text-navy-900">{activeEvent.name}</h1>
        <p className="text-sm text-navy-600">{activeEvent.couple} · {activeEvent.venue} · {activeEvent.date}</p>
      </div>

      <PageHeader
        eyebrow="Insights & Printable Exports"
        title="Analytics & Reports"
        subtitle="Track seating completion, preference satisfaction, table utilization, and export printable table-wise guest lists."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
              Print Seating Chart
            </Button>
            <Button variant="secondary" size="sm" icon={Users} onClick={handleExportGuestList}>
              Export Guest List
            </Button>
            <Button size="sm" icon={Download} onClick={handleExportSeatingChart}>
              Export Seating CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Preference Satisfaction', value: `${prefSatisfactionPct}%`, sub: `${unresolvedPrefs.length} unresolved pref(s)`, icon: Sparkles },
          { label: 'Seating Completion', value: `${stats.completionPct}%`, sub: `${stats.assignedConfirmed}/${stats.confirmedGuests} confirmed seated`, icon: Armchair },
          { label: 'Overall Capacity Used', value: `${overallUtil}%`, sub: `${stats.availableSeats} seats remaining`, icon: BarChart3 },
          { label: 'Accessible Demand', value: `${accessUtil}%`, sub: `${stats.wheelchairGuests} of ${stats.accessibleSeats} acc. seats`, icon: Accessibility },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} glass padding="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-navy-500">{card.label}</p>
                  <p className="text-3xl font-bold text-navy-900 mt-1 tabular-nums">{card.value}</p>
                  <p className="text-xs text-navy-400 mt-1">{card.sub}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-soft-lavender text-royal-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card gradientBorder>
          <CardHeader icon={BarChart3} title="Table Utilization (%)" subtitle="Occupied seat share per venue table" />
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tableFillData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(229,193,106,0.12)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#C4BDD6', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#9C94B4', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                <Bar dataKey="utilization" fill="#5D40CC" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Utensils} title="Dietary Breakdown" subtitle="Active attendees by meal preference" />
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={dietaryData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3}>
                  {dietaryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={DIET_COLORS[idx % DIET_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 mt-2 text-xs text-navy-600">
            {dietaryData.map((d, i) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: DIET_COLORS[i % DIET_COLORS.length] }} />
                {d.name}: <strong className="text-navy-900">{d.value}</strong>
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Family Grouping Cohesion & Unresolved Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader icon={HeartHandshake} title="Family Grouping Cohesion" subtitle="Percentage of seated members kept together at one table" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {familyCohesion.map((fc) => (
              <div key={fc.id} className="rounded-xl border border-royal-100 bg-cream/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-navy-900 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: fc.color }} />
                    {fc.name}
                  </span>
                  <span className="text-xs font-bold text-royal-700 tabular-nums">{fc.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-white border border-royal-100 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${fc.pct}%`, backgroundColor: fc.color }} />
                </div>
                <p className="text-[11px] text-navy-500">
                  {fc.seated === 0
                    ? 'No members seated yet'
                    : `${fc.maxTogether}/${fc.seated} seated together across ${fc.tablesUsed} table${fc.tablesUsed > 1 ? 's' : ''}`}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card glass>
          <CardHeader icon={AlertTriangle} title={`Unresolved Preferences (${unresolvedPrefs.length})`} subtitle="Soft preferences not currently met" />
          {unresolvedPrefs.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-700 font-medium">
              All soft warm-area and zone preferences for seated guests are currently satisfied!
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {unresolvedPrefs.slice(0, 12).map((u, idx) => (
                <div key={`${u.guest}-${idx}`} className="p-2.5 rounded-xl bg-white border border-amber-200 text-xs">
                  <p className="font-bold text-navy-900">{u.guest}</p>
                  <p className="text-[11px] text-navy-500 mt-0.5">{u.issue}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Printable Table-Wise Guest List */}
      <Card>
        <CardHeader icon={Printer} title="Table-Wise Guest List" subtitle="Ready for event-day check-in sheets and venue printing" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeEvent.tables.map((t) => {
            const occupants = activeEvent.guests.filter(
              (g) => g.assignedTableId === t.id && g.rsvpStatus !== 'declined'
            );
            return (
              <div key={t.id} className="rounded-xl border border-royal-100 bg-cream/40 p-4 break-inside-avoid">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-royal-100">
                  <h4 className="font-serif text-sm font-bold text-navy-900">{t.name}</h4>
                  <Badge variant="royal" size="xs">{occupants.length}/{t.capacity}</Badge>
                </div>
                {occupants.length === 0 ? (
                  <p className="text-xs text-navy-400 italic">No guests assigned</p>
                ) : (
                  <ul className="space-y-1 text-xs text-navy-700">
                    {occupants.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{g.name}</span>
                        <span className="text-[10px] text-navy-400 shrink-0">{g.dietary}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  XCircle,
  UserPlus,
  Search,
  RefreshCw,
  ArrowRight,
  History,
  Accessibility,
  Flame,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Toggle } from '../components/ui/Toggle';
import { formatRelativeTime, getInitials, RSVP_STATUS_META } from '../utils/helpers';

export function RsvpPage() {
  const { activeEvent, stats, apiStatus, registerLateGuest, updateGuest, runOptimization } = useApp();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [lateOpen, setLateOpen] = useState(false);
  const [lateError, setLateError] = useState('');
  const [reoptimizing, setReoptimizing] = useState(false);
  const [diffPlan, setDiffPlan] = useState(null);
  const [needsReopt, setNeedsReopt] = useState(false);
  const [lateForm, setLateForm] = useState({
    name: '',
    familyId: '',
    rsvpStatus: 'confirmed',
    wheelchairRequired: false,
    isElderly: false,
    dietary: 'Vegetarian',
  });

  const familyMap = useMemo(
    () => new Map(activeEvent.families.map((f) => [f.id, f])),
    [activeEvent.families]
  );
  const tableMap = useMemo(
    () => new Map(activeEvent.tables.map((t) => [t.id, t])),
    [activeEvent.tables]
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeEvent.guests.filter((g) => {
      const okStatus = filter === 'all' || g.rsvpStatus === filter;
      const okQuery =
        !q ||
        g.name.toLowerCase().includes(q) ||
        (familyMap.get(g.familyId)?.name || '').toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [activeEvent.guests, filter, query, familyMap]);

  const handleStatusChange = async (guest, nextStatus) => {
    await updateGuest(guest.id, { rsvpStatus: nextStatus });
    setNeedsReopt(true);
    showToast({
      type: nextStatus === 'confirmed' ? 'success' : nextStatus === 'declined' ? 'warning' : 'info',
      title: 'RSVP Updated',
      message: `${guest.name} marked as ${nextStatus}. Click Re-Optimize to update seating cleanly.`,
    });
  };

  const handlePreferenceToggle = async (guest, field, label) => {
    const nextVal = !guest[field];
    await updateGuest(guest.id, { [field]: nextVal });
    setNeedsReopt(true);
    showToast({
      type: 'info',
      title: 'Preference Updated',
      message: `${guest.name}: ${label} ${nextVal ? 'enabled' : 'disabled'}.`,
    });
  };

  const handleAddLateGuest = async (e) => {
    e.preventDefault();
    if (!lateForm.name.trim()) {
      setLateError('Guest name is required.');
      return;
    }
    setLateError('');
    try {
      await registerLateGuest({
        ...lateForm,
        preferWarmArea: lateForm.isElderly,
        notes: 'Added via late RSVP registration',
      });
      setNeedsReopt(true);
      showToast({
        type: 'success',
        title: 'Late Guest Registered',
        message: `${lateForm.name} added. Click "Re-Optimize Seating" to seat them with minimal disruption.`,
      });
      setLateForm({
        name: '',
        familyId: '',
        rsvpStatus: 'confirmed',
        wheelchairRequired: false,
        isElderly: false,
        dietary: 'Vegetarian',
      });
      setLateOpen(false);
    } catch (err) {
      setLateError(err.message || 'Could not register guest.');
    }
  };

  const handleReoptimize = async () => {
    setReoptimizing(true);
    try {
      const result = await runOptimization({ reoptimize: true, includePending: true });
      setDiffPlan(result);
      setNeedsReopt(false);
      if (result.status === 'OPTIMAL' || result.status === 'FEASIBLE') {
        showToast({
          type: 'success',
          title: 'Seating Re-Optimized',
          message: `Preserved ${result.preservedCount} seat(s), moved ${result.movedCount} guest(s) in ${result.executionTimeMs} ms.`,
        });
      } else {
        showToast({
          type: 'error',
          title: 'Re-Optimization Infeasible',
          message: 'Add capacity or resolve conflicting rules before applying changes.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Backend Required',
        message: err.message || 'Start FastAPI to run CP-SAT re-optimization.',
      });
    } finally {
      setReoptimizing(false);
    }
  };

  const movedAssignments = (diffPlan?.assignments || []).filter((a) => a.moved);
  const newlySeated = (diffPlan?.assignments || []).filter((a) => !a.previousTableId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Attendance & Dynamic Re-Optimization"
        title="RSVP Management"
        subtitle="Manage attendance changes, preferences, and late arrivals—then re-optimize seating while preserving existing assignments."
        actions={
          <>
            <Button
              variant={needsReopt ? 'gold' : 'secondary'}
              size="sm"
              icon={reoptimizing ? Loader2 : RefreshCw}
              disabled={reoptimizing || apiStatus !== 'connected'}
              onClick={handleReoptimize}
            >
              {reoptimizing ? 'Re-Optimizing...' : 'Re-Optimize Seating'}
            </Button>
            <Button size="sm" icon={UserPlus} onClick={() => setLateOpen(true)}>
              Add Late RSVP
            </Button>
          </>
        }
      />

      {needsReopt && (
        <Card className="bg-amber-50 border-amber-300" padding="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs font-bold text-amber-900">
              RSVP or guest preferences changed. Re-optimize to preserve existing seats while satisfying all hard constraints.
            </p>
            <Button size="xs" variant="gold" icon={RefreshCw} onClick={handleReoptimize} disabled={reoptimizing}>
              Re-Optimize Now
            </Button>
          </div>
        </Card>
      )}

      {/* Old vs. New Seating Plan Comparison */}
      {diffPlan && (
        <Card gradientBorder>
          <CardHeader
            icon={ShieldCheck}
            title="Old vs. New Seating Plan Comparison"
            subtitle={`Status: ${diffPlan.status} · ${diffPlan.executionTimeMs} ms · ${diffPlan.satisfactionPct}% satisfaction`}
            action={
              <button
                type="button"
                onClick={() => setDiffPlan(null)}
                className="text-xs font-semibold text-navy-500 hover:text-navy-900"
              >
                Dismiss
              </button>
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-center">
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">{diffPlan.preservedCount ?? 0}</p>
              <p className="text-[11px] font-semibold text-emerald-800">Unchanged Seats (Preserved)</p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-center">
              <p className="text-2xl font-bold text-amber-700 tabular-nums">{movedAssignments.length}</p>
              <p className="text-[11px] font-semibold text-amber-800">Guests Moved Tables</p>
            </div>
            <div className="rounded-xl bg-soft-lavender border border-royal-200 p-3.5 text-center">
              <p className="text-2xl font-bold text-royal-700 tabular-nums">{newlySeated.length}</p>
              <p className="text-[11px] font-semibold text-royal-800">Newly Seated Guests</p>
            </div>
          </div>

          {(movedAssignments.length > 0 || newlySeated.length > 0) && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {newlySeated.map((a) => (
                <div key={a.guestId} className="px-3 py-2 rounded-lg bg-soft-lavender/50 border border-royal-100 text-xs flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900">{a.guestName}</span>
                  <span className="inline-flex items-center gap-1.5 text-royal-700 font-semibold">
                    Unassigned <ArrowRight className="w-3 h-3" /> {a.tableName}
                  </span>
                </div>
              ))}
              {movedAssignments.map((a) => (
                <div key={a.guestId} className="px-3 py-2 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900">{a.guestName}</span>
                  <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
                    {tableMap.get(a.previousTableId)?.name || 'Previous'} <ArrowRight className="w-3 h-3" /> {a.tableName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { key: 'confirmed', label: 'Confirmed', count: stats.confirmedGuests, icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
          { key: 'pending', label: 'Pending Response', count: stats.pendingGuests, icon: Clock, cls: 'text-amber-600 bg-amber-50 border-amber-200' },
          { key: 'declined', label: 'Declined', count: stats.declinedGuests, icon: XCircle, cls: 'text-rose-600 bg-rose-50 border-rose-200' },
        ].map((item) => {
          const Icon = item.icon;
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(active ? 'all' : item.key)}
              className={`text-left rounded-2xl p-5 border transition-all bg-white shadow-card hover:shadow-card-hover ${
                active ? 'border-royal-400 ring-2 ring-royal-300/40' : 'border-royal-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-navy-500">{item.label}</p>
                  <p className="text-3xl font-bold text-navy-900 mt-1 tabular-nums">{item.count}</p>
                </div>
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${item.cls}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card padding="p-4" className="xl:col-span-2">
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <Input
              className="flex-1"
              icon={Search}
              placeholder="Search guests by name or family..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              className="sm:w-44"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'pending', label: 'Pending' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
          </div>

          <div className="divide-y divide-royal-50">
            {list.map((g) => {
              const fam = familyMap.get(g.familyId);
              const meta = RSVP_STATUS_META[g.rsvpStatus] || RSVP_STATUS_META.pending;
              return (
                <div key={g.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: fam?.color || '#7657E8' }}
                    >
                      {getInitials(g.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-navy-900">{g.name}</p>
                        <Badge variant={meta.variant} dot size="xs">{meta.label}</Badge>
                      </div>
                      <p className="text-xs text-navy-400 truncate mt-0.5">
                        {fam?.name || 'Individual'} · {tableMap.get(g.assignedTableId)?.name || 'Unseated'}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <button
                          type="button"
                          onClick={() => handlePreferenceToggle(g, 'wheelchairRequired', 'Wheelchair access')}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                            g.wheelchairRequired ? 'bg-sky-500 text-white border-sky-500' : 'bg-white text-navy-400 border-royal-100 hover:border-sky-300'
                          }`}
                        >
                          <Accessibility className="w-2.5 h-2.5" /> Wheelchair
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreferenceToggle(g, 'preferWarmArea', 'Warm area preference')}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                            g.preferWarmArea ? 'bg-champagne-500 text-white border-champagne-500' : 'bg-white text-navy-400 border-royal-100 hover:border-champagne-300'
                          }`}
                        >
                          <Flame className="w-2.5 h-2.5" /> Warm
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {['confirmed', 'pending', 'declined'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(g, st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border capitalize transition-all ${
                          g.rsvpStatus === st
                            ? st === 'confirmed'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : st === 'pending'
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-navy-600 border-royal-100 hover:bg-soft-lavender'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {list.length === 0 && (
              <div className="py-10 text-center text-sm text-navy-400">
                <CalendarCheck2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
                No guests match this RSVP filter.
              </div>
            )}
          </div>
        </Card>

        {/* RSVP Change History */}
        <Card glass className="h-fit">
          <CardHeader icon={History} title="RSVP Change Log" subtitle="Recent attendance updates" />
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {(activeEvent.rsvpHistory || []).length === 0 ? (
              <p className="text-xs text-navy-400 italic py-6 text-center">No RSVP changes logged yet.</p>
            ) : (
              (activeEvent.rsvpHistory || []).slice(0, 12).map((entry) => (
                <div key={entry.id} className="p-3 rounded-xl bg-white border border-royal-100 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-navy-900 truncate">{entry.guestName}</span>
                    <Badge variant={entry.newStatus === 'confirmed' ? 'success' : entry.newStatus === 'declined' ? 'danger' : 'warning'} size="xs">
                      {entry.newStatus}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-navy-500">
                    {entry.changeType === 'late_registration'
                      ? 'Late RSVP registration'
                      : `${entry.previousStatus} → ${entry.newStatus}`}
                    {entry.reason ? ` · ${entry.reason}` : ''}
                  </p>
                  <p className="text-[10px] text-navy-400">{formatRelativeTime(entry.timestamp)}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={lateOpen}
        onClose={() => setLateOpen(false)}
        title="Register Late RSVP Guest"
        subtitle="Quickly log a last-minute addition without losing track of accessibility needs."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setLateOpen(false)}>Cancel</Button>
            <Button size="sm" type="submit" form="late-rsvp-form">Register Guest</Button>
          </>
        }
      >
        <form id="late-rsvp-form" onSubmit={handleAddLateGuest} className="space-y-4">
          <Input
            label="Guest Name"
            required
            placeholder="e.g., Kabir Malhotra"
            value={lateForm.name}
            error={lateError}
            onChange={(e) => {
              setLateError('');
              setLateForm((f) => ({ ...f, name: e.target.value }));
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Family Group"
              value={lateForm.familyId}
              onChange={(e) => setLateForm((f) => ({ ...f, familyId: e.target.value }))}
              options={[
                { value: '', label: 'Individual Guest' },
                ...activeEvent.families.map((f) => ({ value: f.id, label: f.name })),
              ]}
            />
            <Select
              label="Attendance Status"
              value={lateForm.rsvpStatus}
              onChange={(e) => setLateForm((f) => ({ ...f, rsvpStatus: e.target.value }))}
              options={[
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'pending', label: 'Pending' },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Toggle
              label="Wheelchair Access"
              checked={lateForm.wheelchairRequired}
              onChange={(v) => setLateForm((f) => ({ ...f, wheelchairRequired: v }))}
            />
            <Toggle
              label="Elderly / Warm Area"
              checked={lateForm.isElderly}
              onChange={(v) => setLateForm((f) => ({ ...f, isElderly: v }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}

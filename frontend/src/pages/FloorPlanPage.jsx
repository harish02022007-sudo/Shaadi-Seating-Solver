import React, { useMemo, useState } from 'react';
import {
  Accessibility,
  Flame,
  AlertTriangle,
  CheckCircle2,
  Users,
  ArrowRightLeft,
  UserMinus,
  GripVertical,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { getInitials, RSVP_STATUS_META, TABLE_ZONES } from '../utils/helpers';

function getRectSeatPosition(idx, total) {
  const halfW = 72;
  const halfH = 44;
  const topCount = Math.ceil(total / 2);
  const bottomCount = total - topCount;
  if (idx < topCount) {
    const t = topCount === 1 ? 0 : (idx / (topCount - 1)) * 2 - 1;
    return { x: t * (halfW - 14), y: -halfH - 5 };
  }
  const bIdx = idx - topCount;
  const t = bottomCount === 1 ? 0 : (bIdx / (bottomCount - 1)) * 2 - 1;
  return { x: t * (halfW - 14), y: halfH + 5 };
}

export function FloorPlanPage() {
  const { activeEvent, updateGuest, validateCurrentPlan, apiStatus } = useApp();
  const { showToast } = useToast();
  const [selectedTableId, setSelectedTableId] = useState(activeEvent.tables[0]?.id || null);
  const [highlightMode, setHighlightMode] = useState('all');
  const [swapSourceGuest, setSwapSourceGuest] = useState(null);
  const [swapTargetId, setSwapTargetId] = useState('');
  const [draggingGuestId, setDraggingGuestId] = useState(null);
  const [dragOverTableId, setDragOverTableId] = useState(null);
  const [inspectGuest, setInspectGuest] = useState(null);
  const [validationReport, setValidationReport] = useState(null);

  const zoneMap = useMemo(() => new Map(TABLE_ZONES.map((z) => [z.id, z])), []);
  const familyMap = useMemo(
    () => new Map(activeEvent.families.map((f) => [f.id, f])),
    [activeEvent.families]
  );
  const guestMap = useMemo(
    () => new Map(activeEvent.guests.map((g) => [g.id, g])),
    [activeEvent.guests]
  );

  const selectedTable =
    activeEvent.tables.find((t) => t.id === selectedTableId) || activeEvent.tables[0];

  const getTableDiagnostics = (tbl) => {
    const occupants = activeEvent.guests.filter(
      (g) => g.assignedTableId === tbl.id && g.rsvpStatus !== 'declined'
    );
    const overCapacity = occupants.length > tbl.capacity;
    const accessViolation =
      occupants.some((g) => g.wheelchairRequired) && !tbl.isWheelchairAccessible;
    let hasConflict = false;
    for (let i = 0; i < occupants.length; i += 1) {
      for (let j = i + 1; j < occupants.length; j += 1) {
        if ((occupants[i].conflictsWith || []).includes(occupants[j].id)) {
          hasConflict = true;
        }
      }
    }
    const invalid = overCapacity || accessViolation || hasConflict;
    return { occupants, overCapacity, accessViolation, hasConflict, invalid };
  };

  const canDropGuestOnTable = (guest, targetTable) => {
    if (!guest || !targetTable) return { ok: false, reason: 'Invalid target' };
    if (guest.assignedTableId === targetTable.id) return { ok: true, reason: 'Same table' };
    const existing = activeEvent.guests.filter(
      (g) => g.assignedTableId === targetTable.id && g.rsvpStatus !== 'declined' && g.id !== guest.id
    );
    if (existing.length >= targetTable.capacity) {
      return { ok: false, reason: `${targetTable.name} is full (${targetTable.capacity}/${targetTable.capacity})` };
    }
    if (guest.wheelchairRequired && !targetTable.isWheelchairAccessible) {
      return { ok: false, reason: `${guest.name} requires a wheelchair-accessible table` };
    }
    const conflict = existing.find((o) => (guest.conflictsWith || []).includes(o.id));
    if (conflict) {
      return { ok: false, reason: `Conflict with ${conflict.name}` };
    }
    return { ok: true, reason: 'Valid placement' };
  };

  const handleMoveGuest = async (guest, targetTableId) => {
    const targetTable = activeEvent.tables.find((t) => t.id === targetTableId);
    if (!targetTable) {
      await updateGuest(guest.id, { assignedTableId: null });
      showToast({ type: 'info', title: 'Guest Unseated', message: `${guest.name} moved to unassigned pool.` });
      return;
    }

    const check = canDropGuestOnTable(guest, targetTable);
    if (!check.ok) {
      showToast({
        type: 'error',
        title: 'Constraint Blocked Move',
        message: check.reason,
      });
      return;
    }
    if (guest.assignedTableId === targetTableId) return;

    await updateGuest(guest.id, { assignedTableId: targetTableId });
    setSelectedTableId(targetTableId);
    showToast({
      type: 'success',
      title: 'Guest Reassigned',
      message: `${guest.name} moved to ${targetTable.name}. All hard constraints passed.`,
    });
  };

  const handleSwapGuests = async () => {
    if (!swapSourceGuest || !swapTargetId) return;
    const guestA = swapSourceGuest;
    const guestB = guestMap.get(swapTargetId);
    if (!guestB) return;

    const tblA = activeEvent.tables.find((t) => t.id === guestA.assignedTableId);
    const tblB = activeEvent.tables.find((t) => t.id === guestB.assignedTableId);
    if (!tblA || !tblB) return;

    if (guestA.wheelchairRequired && !tblB.isWheelchairAccessible) {
      showToast({ type: 'error', title: 'Swap Blocked', message: `${guestA.name} requires a wheelchair-accessible table.` });
      return;
    }
    if (guestB.wheelchairRequired && !tblA.isWheelchairAccessible) {
      showToast({ type: 'error', title: 'Swap Blocked', message: `${guestB.name} requires a wheelchair-accessible table.` });
      return;
    }

    const othersAtB = activeEvent.guests.filter(
      (g) => g.assignedTableId === tblB.id && g.id !== guestB.id && g.rsvpStatus !== 'declined'
    );
    const othersAtA = activeEvent.guests.filter(
      (g) => g.assignedTableId === tblA.id && g.id !== guestA.id && g.rsvpStatus !== 'declined'
    );
    const conflictInB = othersAtB.find((o) => (guestA.conflictsWith || []).includes(o.id));
    if (conflictInB) {
      showToast({ type: 'error', title: 'Swap Blocked', message: `${guestA.name} conflicts with ${conflictInB.name} at ${tblB.name}.` });
      return;
    }
    const conflictInA = othersAtA.find((o) => (guestB.conflictsWith || []).includes(o.id));
    if (conflictInA) {
      showToast({ type: 'error', title: 'Swap Blocked', message: `${guestB.name} conflicts with ${conflictInA.name} at ${tblA.name}.` });
      return;
    }

    await updateGuest(guestA.id, { assignedTableId: tblB.id });
    await updateGuest(guestB.id, { assignedTableId: tblA.id });
    showToast({
      type: 'success',
      title: 'Guests Swapped',
      message: `Swapped ${guestA.name} (${tblA.name}) and ${guestB.name} (${tblB.name}).`,
    });
    setSwapSourceGuest(null);
    setSwapTargetId('');
  };

  const handleValidatePlan = async () => {
    try {
      if (apiStatus !== 'connected') {
        const anyInvalid = activeEvent.tables.some((t) => getTableDiagnostics(t).invalid);
        showToast({
          type: anyInvalid ? 'warning' : 'success',
          title: anyInvalid ? 'Local Constraint Alert' : 'All Table Checks Passed',
          message: 'Connect FastAPI backend for full 6-rule mathematical validation.',
        });
        return;
      }
      const report = await validateCurrentPlan(true);
      setValidationReport(report);
      showToast({
        type: report.valid ? 'success' : 'warning',
        title: report.valid ? 'Floor Plan 100% Valid' : `${report.totalViolations} Violation(s) Found`,
        message: report.valid ? 'Every hard constraint passed verification.' : 'Inspect flagged checks below.',
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Validation Error', message: err.message });
    }
  };

  const unassignedGuests = activeEvent.guests.filter(
    (g) => !g.assignedTableId && g.rsvpStatus !== 'declined'
  );
  const draggingGuest = draggingGuestId ? guestMap.get(draggingGuestId) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive Drag-and-Drop Layout"
        title="Wedding Floor Plan"
        subtitle="Drag any guest onto a table to reassign, swap seated pairs, or validate every hard constraint live."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={ShieldCheck} onClick={handleValidatePlan}>
              Validate Plan
            </Button>
            <div className="flex flex-wrap gap-1 bg-white/90 p-1 rounded-xl border border-royal-100 shadow-sm">
              {[
                { id: 'all', label: 'All' },
                { id: 'warm', label: 'Warm' },
                { id: 'accessible', label: 'Accessible' },
                { id: 'conflicts', label: 'Alerts' },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setHighlightMode(mode.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    highlightMode === mode.id
                      ? 'bg-royal-500 text-white shadow-sm'
                      : 'text-navy-600 hover:bg-soft-lavender'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </>
        }
      />

      {validationReport && (
        <Card
          className={
            validationReport.valid
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-rose-50/70 border-rose-200'
          }
          padding="p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-navy-900">
              {validationReport.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              )}
              {validationReport.valid
                ? 'Backend verification passed all 6 hard constraints.'
                : `${validationReport.totalViolations} hard-constraint violation(s) detected.`}
            </div>
            <button
              type="button"
              onClick={() => setValidationReport(null)}
              className="text-xs font-semibold text-navy-500 hover:text-navy-900"
            >
              Dismiss
            </button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Main Floor Canvas */}
        <Card className="xl:col-span-2" gradientBorder padding="p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3 text-xs text-navy-500">
            <span className="font-medium">
              {draggingGuest
                ? `Drop "${draggingGuest.name}" onto a glowing green table`
                : 'Tip: Drag a guest card from the right panel onto any table to move them.'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="relative w-full min-w-[560px] min-h-[500px] rounded-2xl ballroom-surface border border-champagne-300/80 shadow-inner overflow-hidden p-4">
              {/* Ornamental inner gold frame */}
              <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-champagne-400/35" />
              {/* Spotlight halo behind Mandap */}
              <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full bg-champagne-300/35 blur-2xl" />
              {/* Architectural Zone Watermarks */}
              <span className="pointer-events-none select-none absolute left-5 top-20 text-[10px] font-bold uppercase tracking-[0.22em] text-royal-400/60">
                Quiet Lounge
              </span>
              <span className="pointer-events-none select-none absolute right-5 top-20 text-[10px] font-bold uppercase tracking-[0.22em] text-champagne-700/55">
                Warm Wing
              </span>
              <span className="pointer-events-none select-none absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-[0.22em] text-royal-400/60">
                Dance Floor
              </span>

              {/* Mandap & Stage */}
              <div className="absolute top-5 left-1/2 -translate-x-1/2 px-9 py-2.5 rounded-2xl bg-navy-gradient text-champagne-200 border border-champagne-300/60 shadow-nav text-xs font-bold uppercase tracking-[0.24em] whitespace-nowrap">
                Mandap &amp; Sangeet Stage
              </div>

              {/* Entrance indicator */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-white/90 border border-royal-200 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-500">
                Grand Ramp Entrance
              </div>

              {activeEvent.tables.map((tbl) => {
                const diag = getTableDiagnostics(tbl);
                const isSelected = selectedTable?.id === tbl.id;
                const isDragOver = dragOverTableId === tbl.id;
                const dropCheck = draggingGuest ? canDropGuestOnTable(draggingGuest, tbl) : null;

                const dimmed =
                  !draggingGuest &&
                  ((highlightMode === 'warm' && !tbl.isWarmArea) ||
                    (highlightMode === 'accessible' && !tbl.isWheelchairAccessible) ||
                    (highlightMode === 'conflicts' && !diag.invalid));

                const ringColor = isDragOver && dropCheck
                  ? dropCheck.ok
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-4 ring-emerald-400/50 shadow-[0_0_24px_rgba(52,211,153,0.45)]'
                    : 'border-rose-400 bg-rose-500/25 text-rose-100 ring-4 ring-rose-400/50 shadow-[0_0_24px_rgba(251,113,133,0.45)]'
                  : diag.invalid
                  ? 'border-rose-400 bg-rose-950/80 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.35)]'
                  : tbl.isWheelchairAccessible
                  ? 'border-sky-400 bg-sky-950/75 text-sky-100 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                  : tbl.isWarmArea
                  ? 'border-champagne-400 bg-[#241B0B]/85 text-champagne-200 shadow-[0_0_22px_rgba(229,193,106,0.28)]'
                  : 'border-emerald-400 bg-emerald-950/75 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.25)]';

                const seatDots = Array.from({ length: tbl.capacity });
                const shortName = tbl.name.includes('·') ? tbl.name.split('·')[1].trim() : tbl.name;

                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => setSelectedTableId(tbl.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverTableId(tbl.id);
                    }}
                    onDragLeave={() => setDragOverTableId((prev) => (prev === tbl.id ? null : prev))}
                    onDrop={(e) => {
                      e.preventDefault();
                      const gid = e.dataTransfer.getData('text/plain') || draggingGuestId;
                      setDragOverTableId(null);
                      setDraggingGuestId(null);
                      const guest = guestMap.get(gid);
                      if (guest) handleMoveGuest(guest, tbl.id);
                    }}
                    style={{
                      left: `${tbl.position?.x ?? 50}%`,
                      top: `${tbl.position?.y ?? 50}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-200 group ${
                      dimmed ? 'opacity-25 scale-95' : 'opacity-100'
                    } ${isSelected || isDragOver ? 'scale-110 z-20' : 'hover:scale-105 z-10'}`}
                  >
                    <div className="relative flex items-center justify-center">
                      {seatDots.map((_, i) => {
                        const pos =
                          tbl.shape === 'rectangular'
                            ? getRectSeatPosition(i, tbl.capacity)
                            : (() => {
                                const angle = (i / tbl.capacity) * Math.PI * 2 - Math.PI / 2;
                                return { x: Math.cos(angle) * 47, y: Math.sin(angle) * 47 };
                              })();
                        const filled = i < diag.occupants.length;
                        return (
                          <span
                            key={i}
                            style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
                            className={`absolute w-3 h-3 rounded-full border transition-colors ${
                              filled
                                ? diag.invalid
                                  ? 'bg-rose-400 border-rose-300 shadow-[0_0_8px_rgba(251,113,133,0.7)]'
                                  : 'bg-royal-400 border-royal-200 shadow-[0_0_8px_rgba(167,139,250,0.7)]'
                                : 'bg-[#0B1021] border-champagne-400/40'
                            }`}
                          />
                        );
                      })}

                      <div
                        className={`border-2 flex flex-col items-center justify-center shadow-card transition-all ${ringColor} ${
                          tbl.shape === 'rectangular'
                            ? 'w-32 h-20 rounded-2xl'
                            : 'w-[76px] h-[76px] rounded-full'
                        } ${isSelected && !isDragOver ? 'ring-4 ring-royal-400/40 shadow-glow' : ''}`}
                      >
                        <span className="text-xs font-extrabold leading-none">T{tbl.number}</span>
                        <span className="text-[10px] font-semibold mt-1 tabular-nums">
                          {diag.occupants.length}/{tbl.capacity}
                        </span>
                        <div className="flex items-center gap-1 mt-1">
                          {tbl.isWheelchairAccessible && <Accessibility className="w-3 h-3 text-sky-600" />}
                          {tbl.isWarmArea && <Flame className="w-3 h-3 text-champagne-600" />}
                          {diag.invalid && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`mt-2.5 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm border whitespace-nowrap ${
                        isSelected
                          ? 'bg-navy-900 text-champagne-300 border-navy-900'
                          : 'bg-white/95 text-navy-700 border-royal-100'
                      }`}
                    >
                      {shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-3 border-t border-royal-100/70 text-xs text-navy-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500" /> Valid Seating
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500" /> Conflict / Invalid
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-royal-500" /> Occupied / Preferred
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-champagne-400" /> Warm-Area Table
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-sky-500" /> Accessible Table
            </span>
          </div>
        </Card>

        {/* Table Inspector Sidebar */}
        <div className="space-y-4">
          {selectedTable ? (
            (() => {
              const diag = getTableDiagnostics(selectedTable);
              const zone = zoneMap.get(selectedTable.zone);
              return (
                <Card>
                  <CardHeader
                    title={selectedTable.name}
                    subtitle={zone?.label || selectedTable.zone}
                    action={
                      <Badge variant={diag.invalid ? 'danger' : 'success'} dot size="xs">
                        {diag.invalid ? 'Alert' : 'Valid'}
                      </Badge>
                    }
                  />
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <Badge variant="neutral" size="xs">
                      {diag.occupants.length}/{selectedTable.capacity} seats filled
                    </Badge>
                    <Badge variant="royal" size="xs">
                      {Math.max(0, selectedTable.capacity - diag.occupants.length)} vacant
                    </Badge>
                    {selectedTable.isWarmArea && (
                      <Badge variant="gold" icon={Flame} size="xs">Warm Area</Badge>
                    )}
                    {selectedTable.isWheelchairAccessible && (
                      <Badge variant="info" icon={Accessibility} size="xs">Accessible</Badge>
                    )}
                  </div>

                  {diag.invalid && (
                    <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 space-y-1">
                      {diag.overCapacity && <p>• Exceeds maximum capacity.</p>}
                      {diag.accessViolation && <p>• Wheelchair guest requires an accessible table.</p>}
                      {diag.hasConflict && <p>• Conflicting guests are seated together.</p>}
                    </div>
                  )}

                  <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500 mb-2">
                    Seated Guests (Drag to Move)
                  </p>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {diag.occupants.length === 0 ? (
                      <p className="text-xs text-navy-400 italic py-4 text-center rounded-xl bg-cream/60">
                        All {selectedTable.capacity} seats are vacant.
                      </p>
                    ) : (
                      diag.occupants.map((g) => {
                        const fam = familyMap.get(g.familyId);
                        return (
                          <div
                            key={g.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingGuestId(g.id);
                              e.dataTransfer.setData('text/plain', g.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggingGuestId(null);
                              setDragOverTableId(null);
                            }}
                            className="p-2.5 rounded-xl border border-royal-100 bg-white hover:border-royal-300 cursor-grab active:cursor-grabbing space-y-2 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <GripVertical className="w-3.5 h-3.5 text-navy-300 shrink-0" />
                                <span
                                  className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: fam?.color || '#7657E8' }}
                                >
                                  {getInitials(g.name)}
                                </span>
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setInspectGuest(g)}
                                    className="text-xs font-bold text-navy-900 hover:text-royal-700 truncate block text-left"
                                  >
                                    {g.name}
                                  </button>
                                  <p className="text-[10px] text-navy-400 truncate">
                                    {fam?.name || 'Individual'}
                                    {g.wheelchairRequired ? ' · Wheelchair' : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setInspectGuest(g)}
                                  className="p-1.5 rounded-lg text-navy-400 hover:text-royal-700 hover:bg-soft-lavender"
                                  title="View guest details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSwapSourceGuest(g);
                                    setSwapTargetId('');
                                  }}
                                  className="p-1.5 rounded-lg text-navy-400 hover:text-royal-700 hover:bg-soft-lavender"
                                  title="Swap with another guest"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveGuest(g, '')}
                                  className="p-1.5 rounded-lg text-navy-400 hover:text-rose-600 hover:bg-rose-50"
                                  title="Unseat guest"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <Select
                              selectClassName="py-1.5 text-xs"
                              value={g.assignedTableId || ''}
                              onChange={(e) => handleMoveGuest(g, e.target.value)}
                              options={[
                                { value: '', label: 'Move to Unassigned Pool' },
                                ...activeEvent.tables.map((t) => ({
                                  value: t.id,
                                  label: `Move to ${t.name}`,
                                })),
                              ]}
                            />
                          </div>
                        );
                      })
                    )}
                  </div>
                </Card>
              );
            })()
          ) : null}

          {/* Unassigned Pool (Draggable!) */}
          <Card glass>
            <CardHeader
              icon={Users}
              title={`Unassigned Guests (${unassignedGuests.length})`}
              subtitle="Drag onto a table or click to seat"
            />
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {unassignedGuests.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0" /> Every active guest is seated.
                </div>
              ) : (
                unassignedGuests.map((g) => (
                  <div
                    key={g.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggingGuestId(g.id);
                      e.dataTransfer.setData('text/plain', g.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggingGuestId(null);
                      setDragOverTableId(null);
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-royal-100 hover:border-royal-300 cursor-grab active:cursor-grabbing text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-navy-300 shrink-0" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setInspectGuest(g)}
                          className="font-semibold text-navy-900 hover:text-royal-700 truncate block"
                        >
                          {g.name}
                        </button>
                        <p className="text-[10px] text-navy-400 capitalize">
                          {g.rsvpStatus}
                          {g.wheelchairRequired ? ' · Wheelchair' : ''}
                        </p>
                      </div>
                    </div>
                    {selectedTable && (
                      <Button
                        variant="secondary"
                        size="xs"
                        icon={ArrowRightLeft}
                        onClick={() => handleMoveGuest(g, selectedTable.id)}
                      >
                        T{selectedTable.number}
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Guest Quick-View Modal */}
      <Modal
        open={Boolean(inspectGuest)}
        onClose={() => setInspectGuest(null)}
        title={inspectGuest?.name || 'Guest Details'}
        subtitle={
          inspectGuest
            ? familyMap.get(inspectGuest.familyId)?.name || 'Individual Guest'
            : ''
        }
        size="sm"
        footer={<Button size="sm" onClick={() => setInspectGuest(null)}>Close</Button>}
      >
        {inspectGuest && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={RSVP_STATUS_META[inspectGuest.rsvpStatus]?.variant || 'neutral'} dot>
                {RSVP_STATUS_META[inspectGuest.rsvpStatus]?.label || inspectGuest.rsvpStatus}
              </Badge>
              <Badge variant="neutral">{inspectGuest.dietary}</Badge>
              {inspectGuest.wheelchairRequired && <Badge variant="info" icon={Accessibility}>Wheelchair</Badge>}
              {(inspectGuest.isElderly || inspectGuest.preferWarmArea) && <Badge variant="gold" icon={Flame}>Warm Area</Badge>}
            </div>
            <div className="rounded-xl bg-cream/70 border border-royal-100 p-3 space-y-1.5">
              <p><strong className="text-navy-700">Table:</strong> {activeEvent.tables.find((t) => t.id === inspectGuest.assignedTableId)?.name || 'Unassigned'}</p>
              <p><strong className="text-navy-700">Preferred Zone:</strong> {zoneMap.get(inspectGuest.preferredZone)?.label || inspectGuest.preferredZone || 'Any'}</p>
              {inspectGuest.email && <p><strong className="text-navy-700">Email:</strong> {inspectGuest.email}</p>}
              {inspectGuest.phone && <p><strong className="text-navy-700">Phone:</strong> {inspectGuest.phone}</p>}
              {(inspectGuest.conflictsWith || []).length > 0 && (
                <p className="text-rose-700">
                  <strong>Conflicts with:</strong>{' '}
                  {inspectGuest.conflictsWith.map((cid) => guestMap.get(cid)?.name || cid).join(', ')}
                </p>
              )}
              {inspectGuest.notes && <p><strong className="text-navy-700">Notes:</strong> {inspectGuest.notes}</p>}
            </div>
          </div>
        )}
      </Modal>

      {/* Swap Guests Modal */}
      <Modal
        open={Boolean(swapSourceGuest)}
        onClose={() => {
          setSwapSourceGuest(null);
          setSwapTargetId('');
        }}
        title="Swap Two Guests"
        subtitle={
          swapSourceGuest
            ? `Exchange seats for ${swapSourceGuest.name} with another seated guest. Hard constraints are validated before applying.`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSwapSourceGuest(null)}>
              Cancel
            </Button>
            <Button size="sm" icon={ArrowRightLeft} disabled={!swapTargetId} onClick={handleSwapGuests}>
              Validate &amp; Swap
            </Button>
          </>
        }
      >
        {swapSourceGuest && (
          <Select
            label="Select Guest to Swap With"
            placeholder="Choose a seated guest on another table..."
            value={swapTargetId}
            onChange={(e) => setSwapTargetId(e.target.value)}
            options={activeEvent.guests
              .filter(
                (g) =>
                  g.id !== swapSourceGuest.id &&
                  g.assignedTableId &&
                  g.assignedTableId !== swapSourceGuest.assignedTableId &&
                  g.rsvpStatus !== 'declined'
              )
              .map((g) => {
                const t = activeEvent.tables.find((tb) => tb.id === g.assignedTableId);
                return { value: g.id, label: `${g.name} (${t?.name || 'Table'})` };
              })}
          />
        )}
      </Modal>
    </div>
  );
}

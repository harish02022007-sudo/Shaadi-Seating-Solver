import React, { useMemo, useState } from 'react';
import {
  Plus,
  Armchair,
  Pencil,
  Trash2,
  Flame,
  Accessibility,
  MapPin,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Textarea } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Toggle } from '../components/ui/Toggle';
import { EmptyState } from '../components/ui/EmptyState';
import { TABLE_ZONES } from '../utils/helpers';

const EMPTY_TABLE = {
  name: '',
  number: '',
  shape: 'round',
  capacity: 8,
  zone: 'main_stage',
  isWarmArea: false,
  isWheelchairAccessible: false,
  position: { x: 50, y: 50 },
  notes: '',
};

export function TablesPage() {
  const { activeEvent, addTable, updateTable, deleteTable } = useApp();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_TABLE);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const zoneMap = useMemo(() => new Map(TABLE_ZONES.map((z) => [z.id, z])), []);

  const openAdd = () => {
    const nextNum =
      activeEvent.tables.reduce((m, t) => Math.max(m, Number(t.number) || 0), 0) + 1;
    setEditing(null);
    setForm({
      ...EMPTY_TABLE,
      name: `Table ${nextNum}`,
      number: nextNum,
      position: {
        x: Math.min(84, 20 + ((nextNum * 17) % 64)),
        y: Math.min(82, 22 + ((nextNum * 23) % 58)),
      },
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (tbl) => {
    setEditing(tbl);
    setForm({
      name: tbl.name,
      number: tbl.number,
      shape: tbl.shape || 'round',
      capacity: tbl.capacity,
      zone: tbl.zone || 'main_stage',
      isWarmArea: Boolean(tbl.isWarmArea),
      isWheelchairAccessible: Boolean(tbl.isWheelchairAccessible),
      position: { x: tbl.position?.x ?? 50, y: tbl.position?.y ?? 50 },
      notes: tbl.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Table name is required.');
      return;
    }
    const cap = Number(form.capacity);
    if (Number.isNaN(cap) || cap < 2 || cap > 24) {
      setFormError('Capacity must be between 2 and 24 seats.');
      return;
    }
    if (editing) {
      updateTable(editing.id, { ...form, capacity: cap });
      showToast({ type: 'success', title: 'Table Updated', message: `Saved ${form.name}.` });
    } else {
      addTable({ ...form, capacity: cap });
      showToast({ type: 'success', title: 'Table Created', message: `Added ${form.name} (${cap} seats).` });
    }
    setModalOpen(false);
  };

  const totalSeats = activeEvent.tables.reduce((s, t) => s + Number(t.capacity || 0), 0);
  const warmSeats = activeEvent.tables
    .filter((t) => t.isWarmArea)
    .reduce((s, t) => s + Number(t.capacity || 0), 0);
  const accessibleSeats = activeEvent.tables
    .filter((t) => t.isWheelchairAccessible)
    .reduce((s, t) => s + Number(t.capacity || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Venue Configuration"
        title="Table Management"
        subtitle="Configure capacities, seating zones, warm-area markers, wheelchair accessibility, and floor-plan positions."
        actions={
          <Button size="sm" icon={Plus} onClick={openAdd}>
            Add Table
          </Button>
        }
      />

      {/* Quick Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card glass padding="p-4" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500">Total Capacity</p>
            <p className="text-2xl font-bold text-navy-900 mt-0.5 tabular-nums">{totalSeats} seats</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-soft-lavender text-royal-600 flex items-center justify-center">
            <Armchair className="w-5 h-5" />
          </div>
        </Card>
        <Card glass padding="p-4" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500">Warm-Area Seats</p>
            <p className="text-2xl font-bold text-navy-900 mt-0.5 tabular-nums">{warmSeats} seats</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-champagne-100 text-champagne-700 flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
        </Card>
        <Card glass padding="p-4" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500">Accessible Seats</p>
            <p className="text-2xl font-bold text-navy-900 mt-0.5 tabular-nums">{accessibleSeats} seats</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Accessibility className="w-5 h-5" />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Table Grid */}
        <div className="xl:col-span-2">
          {activeEvent.tables.length === 0 ? (
            <Card>
              <EmptyState
                icon={Armchair}
                title="No tables configured"
                description="Add banquet tables to define capacity, accessibility, and warm zones before running the optimizer."
                actionLabel="Add First Table"
                actionIcon={Plus}
                onAction={openAdd}
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeEvent.tables.map((tbl) => {
                const seated = activeEvent.guests.filter(
                  (g) => g.assignedTableId === tbl.id && g.rsvpStatus !== 'declined'
                ).length;
                const fillPct = tbl.capacity ? Math.min(100, Math.round((seated / tbl.capacity) * 100)) : 0;
                const zone = zoneMap.get(tbl.zone);

                return (
                  <Card key={tbl.id} hover padding="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 flex items-center justify-center font-bold text-sm text-white shadow-sm shrink-0 ${
                            tbl.shape === 'rectangular' ? 'rounded-xl' : 'rounded-full'
                          }`}
                          style={{ backgroundColor: zone?.color || '#7657E8' }}
                        >
                          T{tbl.number}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-navy-900 truncate">{tbl.name}</h3>
                          <p className="text-xs text-navy-500 flex items-center gap-1 mt-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {zone?.label || tbl.zone}
                          </p>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(tbl)}
                          className="p-1.5 rounded-lg text-navy-400 hover:text-royal-700 hover:bg-soft-lavender transition-colors"
                          aria-label={`Edit ${tbl.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tbl)}
                          className="p-1.5 rounded-lg text-navy-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          aria-label={`Delete ${tbl.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3.5">
                      <Badge variant="neutral" size="xs">
                        {tbl.shape === 'rectangular' ? 'Rectangular' : 'Round'} · {tbl.capacity} seats
                      </Badge>
                      {tbl.isWarmArea && (
                        <Badge variant="gold" icon={Flame} size="xs">
                          Warm Area
                        </Badge>
                      )}
                      {tbl.isWheelchairAccessible && (
                        <Badge variant="info" icon={Accessibility} size="xs">
                          Accessible
                        </Badge>
                      )}
                    </div>

                    {/* Occupancy Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-navy-600">
                          {seated} / {tbl.capacity} seated
                        </span>
                        <span className="text-navy-400 tabular-nums">
                          Pos ({tbl.position?.x ?? 50}%, {tbl.position?.y ?? 50}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-soft-lavender overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            seated > tbl.capacity
                              ? 'bg-rose-500'
                              : seated === tbl.capacity
                              ? 'bg-emerald-500'
                              : 'bg-royal-gradient'
                          }`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Spatial Mini-Map Preview */}
        <Card gradientBorder className="h-fit sticky top-24">
          <CardHeader
            icon={MapPin}
            title="Position Preview"
            subtitle="Click any table dot to edit its coordinates or flags."
          />
          <div className="relative aspect-[4/3] w-full rounded-2xl ballroom-surface border border-champagne-300/80 overflow-hidden shadow-inner">
            {/* Stage indicator */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-5 py-1 rounded-full bg-navy-900 text-champagne-300 text-[10px] font-bold uppercase tracking-[0.2em] shadow-sm">
              Mandap &amp; Stage
            </div>

            {activeEvent.tables.map((tbl) => (
              <button
                key={tbl.id}
                type="button"
                onClick={() => openEdit(tbl)}
                title={`${tbl.name} (${tbl.capacity} seats)`}
                style={{
                  left: `${tbl.position?.x ?? 50}%`,
                  top: `${tbl.position?.y ?? 50}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center transition-transform hover:scale-110 ${
                  tbl.shape === 'rectangular' ? 'w-14 h-9 rounded-lg' : 'w-10 h-10 rounded-full'
                } ${
                  tbl.isWheelchairAccessible
                    ? 'bg-sky-500 text-white ring-2 ring-sky-200'
                    : tbl.isWarmArea
                    ? 'bg-champagne-400 text-navy-950 ring-2 ring-champagne-200'
                    : 'bg-royal-500 text-white ring-2 ring-royal-200'
                } shadow-md text-[10px] font-bold`}
              >
                T{tbl.number}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-[11px] text-navy-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Accessible
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-champagne-400" /> Warm Area
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-royal-500" /> Standard
            </span>
          </div>
        </Card>
      </div>

      {/* Add / Edit Table Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Table Configuration' : 'Add Banquet Table'}
        subtitle="Define capacity, seating area attributes, and coordinates on the floor plan."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="table-form">
              {editing ? 'Save Table' : 'Add Table'}
            </Button>
          </>
        }
      >
        <form id="table-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              className="sm:col-span-2"
              label="Table Name"
              required
              placeholder="e.g., Table 9 · Amber"
              value={form.name}
              error={formError}
              onChange={(e) => {
                setFormError('');
                setForm((f) => ({ ...f, name: e.target.value }));
              }}
            />
            <Input
              label="Table #"
              type="number"
              min="1"
              max="99"
              value={form.number}
              onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Seat Capacity"
              type="number"
              min="2"
              max="24"
              value={form.capacity}
              onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
            />
            <Select
              label="Shape"
              value={form.shape}
              onChange={(e) => setForm((f) => ({ ...f, shape: e.target.value }))}
              options={[
                { value: 'round', label: 'Round' },
                { value: 'rectangular', label: 'Rectangular' },
              ]}
            />
            <Select
              label="Zone"
              value={form.zone}
              onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
              options={TABLE_ZONES.map((z) => ({ value: z.id, label: z.label }))}
            />
          </div>

          {/* Position sliders + live preview */}
          <div className="rounded-xl bg-cream/70 border border-royal-100 p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-navy-700 mb-1.5">
                  <span>Floor X Position</span>
                  <span className="tabular-nums text-royal-600">{form.position.x}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="90"
                  value={form.position.x}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, position: { ...f.position, x: Number(e.target.value) } }))
                  }
                  className="w-full accent-royal-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-navy-700 mb-1.5">
                  <span>Floor Y Position</span>
                  <span className="tabular-nums text-royal-600">{form.position.y}%</span>
                </div>
                <input
                  type="range"
                  min="16"
                  max="88"
                  value={form.position.y}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, position: { ...f.position, y: Number(e.target.value) } }))
                  }
                  className="w-full accent-royal-500"
                />
              </div>
            </div>
            <div className="relative h-24 w-full rounded-lg bg-white subtle-grid border border-royal-100 overflow-hidden">
              <div className="absolute top-1.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-navy-900 text-champagne-300 text-[9px] font-bold uppercase tracking-widest">
                Stage
              </div>
              <div
                style={{ left: `${form.position.x}%`, top: `${form.position.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center text-[10px] font-bold shadow-md transition-all duration-75 ${
                  form.shape === 'rectangular' ? 'w-11 h-7 rounded-md' : 'w-8 h-8 rounded-full'
                } ${
                  form.isWheelchairAccessible
                    ? 'bg-sky-500 text-white'
                    : form.isWarmArea
                    ? 'bg-champagne-400 text-navy-950'
                    : 'bg-royal-500 text-white'
                }`}
              >
                T{form.number || '?'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Toggle
              label="Warm Seating Area"
              description="Heated indoor zone for elders"
              icon={Flame}
              checked={form.isWarmArea}
              onChange={(v) => setForm((f) => ({ ...f, isWarmArea: v }))}
            />
            <Toggle
              label="Wheelchair Accessible"
              description="Step-free ramp & wide aisle"
              icon={Accessibility}
              checked={form.isWheelchairAccessible}
              onChange={(v) => setForm((f) => ({ ...f, isWheelchairAccessible: v }))}
            />
          </div>

          <Textarea
            label="Table Notes"
            placeholder="Location details or view notes..."
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteTable(deleteTarget.id);
            showToast({ type: 'info', title: 'Table Removed', message: `${deleteTarget.name} was deleted.` });
          }
        }}
        title="Remove Table"
        message={`Delete ${deleteTarget?.name || 'this table'}? Any guests currently assigned to it will become unassigned.`}
        confirmLabel="Delete Table"
      />
    </div>
  );
}

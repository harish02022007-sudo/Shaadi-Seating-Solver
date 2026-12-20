import React, { useMemo, useState } from 'react';
import {
  Plus,
  HeartHandshake,
  Pencil,
  Trash2,
  UserPlus,
  Flame,
  ShieldCheck,
  MapPin,
  X,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Textarea } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Toggle } from '../components/ui/Toggle';
import { EmptyState } from '../components/ui/EmptyState';
import { FAMILY_COLORS, FAMILY_SIDES, getInitials, TABLE_ZONES } from '../utils/helpers';

const EMPTY_FAMILY = {
  name: '',
  side: 'bride',
  preferredZone: 'mandap_front',
  mustSitTogether: false,
  preferWarmArea: false,
  color: FAMILY_COLORS[0],
  notes: '',
};

export function FamiliesPage() {
  const { activeEvent, addFamily, updateFamily, deleteFamily, assignGuestToFamily } = useApp();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FAMILY);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [memberModalFamily, setMemberModalFamily] = useState(null);
  const [sideFilter, setSideFilter] = useState('all');
  const [memberSearch, setMemberSearch] = useState('');

  const filteredFamilies = useMemo(
    () =>
      activeEvent.families.filter((f) => sideFilter === 'all' || f.side === sideFilter),
    [activeEvent.families, sideFilter]
  );

  const zoneLabelMap = useMemo(
    () => new Map(TABLE_ZONES.map((z) => [z.id, z.label])),
    []
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FAMILY,
      color: FAMILY_COLORS[activeEvent.families.length % FAMILY_COLORS.length],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (fam) => {
    setEditing(fam);
    setForm({
      name: fam.name,
      side: fam.side || 'bride',
      preferredZone: fam.preferredZone || 'main_stage',
      mustSitTogether: Boolean(fam.mustSitTogether),
      preferWarmArea: Boolean(fam.preferWarmArea),
      color: fam.color || FAMILY_COLORS[0],
      notes: fam.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Family group name is required.');
      return;
    }
    if (editing) {
      updateFamily(editing.id, form);
      showToast({ type: 'success', title: 'Family Updated', message: `Saved preferences for ${form.name}.` });
    } else {
      addFamily(form);
      showToast({ type: 'success', title: 'Family Created', message: `${form.name} is ready for members.` });
    }
    setModalOpen(false);
  };

  const unassignedGuests = activeEvent.guests.filter((g) => !g.familyId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Relationships & Grouping"
        title="Family Groups"
        subtitle="Organize guests into family units, set mandatory grouping rules, and define warm-area or zone preferences."
        actions={
          <Button size="sm" icon={Plus} onClick={openAdd}>
            Create Family Group
          </Button>
        }
      />

      {activeEvent.families.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Groups' },
            { id: 'bride', label: "Bride's Side" },
            { id: 'groom', label: "Groom's Side" },
            { id: 'mutual', label: 'Mutual Friends' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSideFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                sideFilter === tab.id
                  ? 'bg-navy-900 text-warm-ivory border-navy-900 shadow-sm'
                  : 'bg-white/90 text-navy-600 border-royal-100 hover:border-royal-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {filteredFamilies.length === 0 ? (
        <Card>
          <EmptyState
            icon={HeartHandshake}
            title="No family groups yet"
            description="Create family or friend groups to keep loved ones seated together during optimization."
            actionLabel="Create First Family"
            actionIcon={Plus}
            onAction={openAdd}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredFamilies.map((fam) => {
            const members = activeEvent.guests.filter((g) => g.familyId === fam.id);
            const confirmedCount = members.filter((m) => m.rsvpStatus === 'confirmed').length;
            const sideLabel = FAMILY_SIDES.find((s) => s.id === fam.side)?.label || fam.side;

            return (
              <Card key={fam.id} hover padding="p-5" className="flex flex-col h-full">
                <div
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: fam.color }}
                />

                <div className="flex items-start justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: fam.color }}
                      />
                      <h3 className="font-serif text-lg font-semibold text-navy-900 truncate">
                        {fam.name}
                      </h3>
                    </div>
                    <p className="text-xs text-navy-500 mt-0.5">{sideLabel}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(fam)}
                      className="p-1.5 rounded-lg text-navy-400 hover:text-royal-700 hover:bg-soft-lavender transition-colors"
                      aria-label={`Edit ${fam.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(fam)}
                      className="p-1.5 rounded-lg text-navy-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      aria-label={`Delete ${fam.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Preference Badges */}
                <div className="flex flex-wrap gap-1.5 mt-3.5">
                  <Badge variant="royal" icon={MapPin} size="xs">
                    {zoneLabelMap.get(fam.preferredZone) || fam.preferredZone}
                  </Badge>
                  {fam.mustSitTogether && (
                    <Badge variant="dark" icon={ShieldCheck} size="xs">
                      Must Sit Together
                    </Badge>
                  )}
                  {fam.preferWarmArea && (
                    <Badge variant="gold" icon={Flame} size="xs">
                      Warm Area
                    </Badge>
                  )}
                </div>

                {fam.notes && (
                  <p className="text-xs text-navy-500 mt-3 leading-relaxed">{fam.notes}</p>
                )}

                {/* Member Pills */}
                <div className="mt-4 pt-3.5 border-t border-royal-100/70 flex-1">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
                      Members ({members.length}) · {confirmedCount} confirmed
                    </span>
                    <button
                      type="button"
                      onClick={() => setMemberModalFamily(fam)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 hover:text-royal-800"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Manage
                    </button>
                  </div>

                  {members.length === 0 ? (
                    <p className="text-xs text-navy-400 italic py-2">
                      No members assigned yet. Click Manage to add guests.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {members.slice(0, 6).map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-cream border border-royal-100 text-xs font-medium text-navy-800"
                        >
                          <span
                            className="w-5 h-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
                            style={{ backgroundColor: fam.color }}
                          >
                            {getInitials(m.name)}
                          </span>
                          {m.name.split(' ')[0]}
                        </span>
                      ))}
                      {members.length > 6 && (
                        <span className="px-2.5 py-1 rounded-full bg-soft-lavender text-royal-700 text-xs font-semibold">
                          +{members.length - 6} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Unassigned Guests Notice */}
      {unassignedGuests.length > 0 && (
        <Card glass padding="p-4" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-navy-900">
              {unassignedGuests.length} guest{unassignedGuests.length > 1 ? 's' : ''} without a family group
            </p>
            <p className="text-xs text-navy-500 mt-0.5">
              {unassignedGuests.slice(0, 5).map((g) => g.name).join(', ')}
              {unassignedGuests.length > 5 ? '...' : ''}
            </p>
          </div>
          {activeEvent.families.length > 0 && (
            <Button
              variant="secondary"
              size="xs"
              icon={UserPlus}
              onClick={() => setMemberModalFamily(activeEvent.families[0])}
            >
              Assign to Group
            </Button>
          )}
        </Card>
      )}

      {/* Add / Edit Family Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Family Group' : 'Create Family Group'}
        subtitle="Configure seating proximity, warm-area preference, and zone target."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="family-form">
              {editing ? 'Save Family' : 'Create Family'}
            </Button>
          </>
        }
      >
        <form id="family-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Family / Group Name"
            required
            placeholder="e.g., Verma Family"
            value={form.name}
            error={formError}
            onChange={(e) => {
              setFormError('');
              setForm((f) => ({ ...f, name: e.target.value }));
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Side"
              value={form.side}
              onChange={(e) => setForm((f) => ({ ...f, side: e.target.value }))}
              options={FAMILY_SIDES.map((s) => ({ value: s.id, label: s.label }))}
            />
            <Select
              label="Preferred Seating Zone"
              value={form.preferredZone}
              onChange={(e) => setForm((f) => ({ ...f, preferredZone: e.target.value }))}
              options={TABLE_ZONES.map((z) => ({ value: z.id, label: z.label }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-navy-700">Group Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {FAMILY_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: hex }))}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    form.color === hex ? 'border-navy-900 scale-110 shadow-sm' : 'border-white'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Toggle
              label="Must Sit Together"
              description="Hard grouping rule for solver"
              icon={ShieldCheck}
              checked={form.mustSitTogether}
              onChange={(v) => setForm((f) => ({ ...f, mustSitTogether: v }))}
            />
            <Toggle
              label="Warm Area Preference"
              description="Soft preference for elders"
              icon={Flame}
              checked={form.preferWarmArea}
              onChange={(v) => setForm((f) => ({ ...f, preferWarmArea: v }))}
            />
          </div>

          <Textarea
            label="Notes"
            placeholder="Hospitality or proximity notes for this group..."
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
          />
        </form>
      </Modal>

      {/* Manage Members Modal */}
      <Modal
        open={Boolean(memberModalFamily)}
        onClose={() => {
          setMemberModalFamily(null);
          setMemberSearch('');
        }}
        title={`Manage Members · ${memberModalFamily?.name || ''}`}
        subtitle="Add or remove wedding guests belonging to this family group."
        size="md"
        footer={
          <Button
            size="sm"
            onClick={() => {
              setMemberModalFamily(null);
              setMemberSearch('');
            }}
          >
            Done
          </Button>
        }
      >
        {memberModalFamily && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-navy-700 mb-2">Current Members</p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {activeEvent.guests
                  .filter((g) => g.familyId === memberModalFamily.id)
                  .map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-soft-lavender/[0.45] border border-royal-100 text-xs"
                    >
                      <span className="font-semibold text-navy-900">{g.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          assignGuestToFamily(g.id, '');
                          showToast({ type: 'info', title: 'Removed from Group', message: g.name });
                        }}
                        className="text-navy-500 hover:text-rose-600 p-1"
                        aria-label={`Remove ${g.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                {activeEvent.guests.filter((g) => g.familyId === memberModalFamily.id).length === 0 && (
                  <p className="text-xs text-navy-400 italic py-2">No guests assigned yet.</p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-royal-100 space-y-2.5">
              <p className="text-xs font-bold text-navy-700">Add Guest to Group</p>
              <Input
                icon={Search}
                placeholder="Search guests to add..."
                inputClassName="py-2 text-xs"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {activeEvent.guests
                  .filter(
                    (g) =>
                      g.familyId !== memberModalFamily.id &&
                      (!memberSearch.trim() ||
                        g.name.toLowerCase().includes(memberSearch.trim().toLowerCase()))
                  )
                  .map((g) => {
                    const prevFam = activeEvent.families.find((f) => f.id === g.familyId);
                    return (
                      <div
                        key={g.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-royal-100 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-navy-900">{g.name}</span>
                          {prevFam && (
                            <span className="text-[11px] text-navy-400 ml-2">(currently {prevFam.name})</span>
                          )}
                        </div>
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => {
                            assignGuestToFamily(g.id, memberModalFamily.id);
                            showToast({
                              type: 'success',
                              title: 'Member Added',
                              message: `${g.name} added to ${memberModalFamily.name}.`,
                            });
                          }}
                        >
                          Add
                        </Button>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteFamily(deleteTarget.id);
            showToast({ type: 'info', title: 'Family Deleted', message: `${deleteTarget.name} removed.` });
          }
        }}
        title="Delete Family Group"
        message={`Delete "${deleteTarget?.name || ''}"? Guests in this group will remain in your wedding list as unassigned.`}
        confirmLabel="Delete Family"
      />
    </div>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  Download,
  Pencil,
  Trash2,
  Accessibility,
  Flame,
  AlertTriangle,
  Users,
  FileSpreadsheet,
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
import { downloadCsv, parseGuestsCsv } from '../utils/csv';
import { FAMILY_SIDES, getInitials, RSVP_STATUS_META, TABLE_ZONES } from '../utils/helpers';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  familyId: '',
  side: 'bride',
  rsvpStatus: 'confirmed',
  isElderly: false,
  wheelchairRequired: false,
  preferWarmArea: false,
  preferredZone: 'main_stage',
  dietary: 'Vegetarian',
  assignedTableId: '',
  conflictsWith: [],
  notes: '',
};

export function GuestsPage() {
  const { activeEvent, addGuest, updateGuest, deleteGuest, importGuestsBulk } = useApp();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [search, setSearch] = useState('');
  const [familyFilter, setFamilyFilter] = useState('all');
  const [rsvpFilter, setRsvpFilter] = useState('all');
  const [specialFilter, setSpecialFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name_asc');
  const [conflictSearch, setConflictSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState([]);
  const [importError, setImportError] = useState('');

  const familyMap = useMemo(
    () => new Map(activeEvent.families.map((f) => [f.id, f])),
    [activeEvent.families]
  );
  const tableMap = useMemo(
    () => new Map(activeEvent.tables.map((t) => [t.id, t])),
    [activeEvent.tables]
  );

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeEvent.guests.filter((g) => {
      const fam = familyMap.get(g.familyId);
      const matchQuery =
        !q ||
        g.name.toLowerCase().includes(q) ||
        (g.email || '').toLowerCase().includes(q) ||
        (fam?.name || '').toLowerCase().includes(q) ||
        (g.notes || '').toLowerCase().includes(q);

      const matchFamily =
        familyFilter === 'all' ||
        (familyFilter === 'none' ? !g.familyId : g.familyId === familyFilter);

      const matchRsvp = rsvpFilter === 'all' || g.rsvpStatus === rsvpFilter;

      const matchSpecial =
        specialFilter === 'all' ||
        (specialFilter === 'wheelchair' && g.wheelchairRequired) ||
        (specialFilter === 'elderly' && g.isElderly) ||
        (specialFilter === 'conflict' && (g.conflictsWith || []).length > 0) ||
        (specialFilter === 'unassigned' && !g.assignedTableId && g.rsvpStatus === 'confirmed');

      return matchQuery && matchFamily && matchRsvp && matchSpecial;
    });

    const rsvpOrder = { confirmed: 0, pending: 1, declined: 2 };
    return [...list].sort((a, b) => {
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      if (sortBy === 'rsvp') return (rsvpOrder[a.rsvpStatus] ?? 9) - (rsvpOrder[b.rsvpStatus] ?? 9);
      if (sortBy === 'table') {
        const ta = tableMap.get(a.assignedTableId)?.number ?? 999;
        const tb = tableMap.get(b.assignedTableId)?.number ?? 999;
        return ta - tb;
      }
      return a.name.localeCompare(b.name);
    });
  }, [activeEvent.guests, search, familyFilter, rsvpFilter, specialFilter, sortBy, familyMap, tableMap]);

  const quickCounts = useMemo(() => {
    const gs = activeEvent.guests;
    return {
      all: gs.length,
      confirmed: gs.filter((g) => g.rsvpStatus === 'confirmed').length,
      pending: gs.filter((g) => g.rsvpStatus === 'pending').length,
      wheelchair: gs.filter((g) => g.wheelchairRequired).length,
      conflict: gs.filter((g) => (g.conflictsWith || []).length > 0).length,
      unassigned: gs.filter((g) => !g.assignedTableId && g.rsvpStatus === 'confirmed').length,
    };
  }, [activeEvent.guests]);

  const openAddModal = () => {
    setEditingGuest(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setConflictSearch('');
    setModalOpen(true);
  };

  const openEditModal = (guest) => {
    setEditingGuest(guest);
    setConflictSearch('');
    setForm({
      name: guest.name,
      email: guest.email || '',
      phone: guest.phone || '',
      familyId: guest.familyId || '',
      side: guest.side || 'bride',
      rsvpStatus: guest.rsvpStatus || 'pending',
      isElderly: Boolean(guest.isElderly),
      wheelchairRequired: Boolean(guest.wheelchairRequired),
      preferWarmArea: Boolean(guest.preferWarmArea),
      preferredZone: guest.preferredZone || 'main_stage',
      dietary: guest.dietary || 'Vegetarian',
      assignedTableId: guest.assignedTableId || '',
      conflictsWith: guest.conflictsWith || [],
      notes: guest.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Guest full name is required.');
      return;
    }

    const payload = {
      ...form,
      name: form.name.trim(),
      assignedTableId: form.assignedTableId || null,
    };

    try {
      if (editingGuest) {
        await updateGuest(editingGuest.id, payload);
        showToast({ type: 'success', title: 'Guest Updated', message: `${payload.name}'s profile has been saved.` });
      } else {
        await addGuest(payload);
        showToast({ type: 'success', title: 'Guest Added', message: `${payload.name} added to guest list.` });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Could not save guest.');
      showToast({ type: 'error', title: 'Save Failed', message: err.message || 'Could not save guest.' });
    }
  };

  const toggleConflictGuest = (otherId) => {
    setForm((prev) => {
      const exists = prev.conflictsWith.includes(otherId);
      return {
        ...prev,
        conflictsWith: exists
          ? prev.conflictsWith.filter((id) => id !== otherId)
          : [...prev.conflictsWith, otherId],
      };
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'name',
      'email',
      'phone',
      'family',
      'side',
      'rsvp_status',
      'elderly',
      'wheelchair',
      'warm_area',
      'dietary',
      'assigned_table',
      'notes',
    ];
    const rows = filteredGuests.map((g) => [
      g.name,
      g.email,
      g.phone,
      familyMap.get(g.familyId)?.name || '',
      g.side,
      g.rsvpStatus,
      g.isElderly ? 'Yes' : 'No',
      g.wheelchairRequired ? 'Yes' : 'No',
      g.preferWarmArea ? 'Yes' : 'No',
      g.dietary,
      tableMap.get(g.assignedTableId)?.name || '',
      g.notes,
    ]);
    downloadCsv(`shaadi-guests-${activeEvent.id}.csv`, headers, rows);
    showToast({ type: 'success', title: 'CSV Exported', message: `Downloaded ${rows.length} guest records.` });
  };

  const handleDownloadTemplate = () => {
    downloadCsv(
      'guest-import-template.csv',
      ['name', 'email', 'phone', 'family', 'side', 'rsvp_status', 'elderly', 'wheelchair', 'warm_area', 'dietary', 'notes'],
      [
        ['Aarav Gupta', 'aarav@example.com', '+91 98100 12345', 'Gupta Family', 'bride', 'confirmed', 'No', 'No', 'No', 'Vegetarian', 'College friend'],
        ['Savita Devi', 'savita@example.com', '+91 98100 54321', 'Gupta Family', 'bride', 'confirmed', 'Yes', 'Yes', 'Yes', 'Jain', 'Needs warm ramp access'],
      ]
    );
  };

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { guests, error } = parseGuestsCsv(String(reader.result || ''));
      if (error) {
        setImportError(error);
        setImportPreview([]);
      } else {
        setImportError('');
        setImportPreview(guests);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (importPreview.length === 0) return;
    try {
      const res = await importGuestsBulk(importPreview);
      const added = res?.addedCount ?? importPreview.length;
      const skipped = res?.skippedDuplicates ?? 0;
      showToast({
        type: 'success',
        title: 'Guests Imported',
        message: `Added ${added} guest(s)${skipped > 0 ? `, skipped ${skipped} duplicate(s)` : ''}.`,
      });
      setImportPreview([]);
      setImportError('');
      setImportModalOpen(false);
    } catch (err) {
      setImportError(err.message || 'CSV import failed.');
      showToast({ type: 'error', title: 'Import Failed', message: err.message || 'CSV import failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guest Directory"
        title="Guest Management"
        subtitle="Manage attendees, accessibility requirements, warm-area preferences, conflicts, and CSV imports."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={Upload} onClick={() => setImportModalOpen(true)}>
              Import CSV
            </Button>
            <Button variant="secondary" size="sm" icon={Download} onClick={handleExportCsv}>
              Export CSV
            </Button>
            <Button size="sm" icon={Plus} onClick={openAddModal}>
              Add Guest
            </Button>
          </>
        }
      />

      {/* Quick Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All Guests', count: quickCounts.all, active: rsvpFilter === 'all' && specialFilter === 'all', apply: () => { setRsvpFilter('all'); setSpecialFilter('all'); } },
          { id: 'confirmed', label: 'Confirmed', count: quickCounts.confirmed, active: rsvpFilter === 'confirmed', apply: () => { setRsvpFilter(rsvpFilter === 'confirmed' ? 'all' : 'confirmed'); } },
          { id: 'pending', label: 'Pending RSVP', count: quickCounts.pending, active: rsvpFilter === 'pending', apply: () => { setRsvpFilter(rsvpFilter === 'pending' ? 'all' : 'pending'); } },
          { id: 'wheelchair', label: 'Wheelchair', count: quickCounts.wheelchair, active: specialFilter === 'wheelchair', apply: () => { setSpecialFilter(specialFilter === 'wheelchair' ? 'all' : 'wheelchair'); } },
          { id: 'conflict', label: 'Conflicts', count: quickCounts.conflict, active: specialFilter === 'conflict', apply: () => { setSpecialFilter(specialFilter === 'conflict' ? 'all' : 'conflict'); } },
          { id: 'unassigned', label: 'Unseated Confirmed', count: quickCounts.unassigned, active: specialFilter === 'unassigned', apply: () => { setSpecialFilter(specialFilter === 'unassigned' ? 'all' : 'unassigned'); } },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={chip.apply}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              chip.active
                ? 'bg-navy-900 text-warm-ivory border-navy-900 shadow-sm'
                : 'bg-white/90 text-navy-600 border-royal-100 hover:border-royal-300 hover:bg-soft-lavender/50'
            }`}
          >
            <span>{chip.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                chip.active ? 'bg-champagne-400/25 text-champagne-200' : 'bg-soft-lavender text-royal-700'
              }`}
            >
              {chip.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <Input
              icon={Search}
              placeholder="Search guests by name, email, family..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              value={familyFilter}
              onChange={(e) => setFamilyFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Families' },
                ...activeEvent.families.map((f) => ({ value: f.id, label: f.name })),
                { value: 'none', label: 'No Family' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              value={rsvpFilter}
              onChange={(e) => setRsvpFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All RSVPs' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'pending', label: 'Pending' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              value={specialFilter}
              onChange={(e) => setSpecialFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Needs' },
                { value: 'wheelchair', label: 'Wheelchair' },
                { value: 'elderly', label: 'Elderly' },
                { value: 'conflict', label: 'Conflicts' },
                { value: 'unassigned', label: 'Unseated' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              options={[
                { value: 'name_asc', label: 'Sort: Name A–Z' },
                { value: 'name_desc', label: 'Sort: Name Z–A' },
                { value: 'rsvp', label: 'Sort: RSVP Status' },
                { value: 'table', label: 'Sort: Table #' },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-royal-100/60 text-xs text-navy-500">
          <span>
            Showing <strong className="text-navy-900">{filteredGuests.length}</strong> of{' '}
            <strong className="text-navy-900">{activeEvent.guests.length}</strong> guests
          </span>
          {(search || familyFilter !== 'all' || rsvpFilter !== 'all' || specialFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFamilyFilter('all');
                setRsvpFilter('all');
                setSpecialFilter('all');
              }}
              className="font-semibold text-royal-600 hover:text-royal-800"
            >
              Clear filters
            </button>
          )}
        </div>
      </Card>

      {/* Guest Table */}
      <Card padding="p-0" className="overflow-hidden">
        {filteredGuests.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching guests found"
              description="Try adjusting your search or filters, or add a new guest to your wedding event."
              actionLabel="Add New Guest"
              actionIcon={Plus}
              onAction={openAddModal}
            />
          </div>
        ) : (
          <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-royal-100/70">
            {filteredGuests.map((guest) => {
              const fam = familyMap.get(guest.familyId);
              const tbl = tableMap.get(guest.assignedTableId);
              const rsvpMeta = RSVP_STATUS_META[guest.rsvpStatus] || RSVP_STATUS_META.pending;
              return (
                <div key={guest.id} className="p-4 space-y-2.5 bg-white">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
                        style={{ backgroundColor: fam?.color || '#7657E8' }}
                      >
                        {getInitials(guest.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-navy-900 truncate">{guest.name}</p>
                        <p className="text-xs text-navy-400 truncate">
                          {fam?.name || 'Individual'} · {guest.dietary}
                        </p>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(guest)}
                        className="p-1.5 rounded-lg text-navy-500 hover:bg-soft-lavender hover:text-royal-700"
                        aria-label={`Edit ${guest.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(guest)}
                        className="p-1.5 rounded-lg text-navy-500 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${guest.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={rsvpMeta.variant} dot size="xs">{rsvpMeta.label}</Badge>
                    {tbl && <Badge variant="royal" size="xs">{tbl.name}</Badge>}
                    {guest.wheelchairRequired && <Badge variant="info" icon={Accessibility} size="xs">Wheelchair</Badge>}
                    {(guest.isElderly || guest.preferWarmArea) && <Badge variant="gold" icon={Flame} size="xs">Warm</Badge>}
                    {(guest.conflictsWith || []).length > 0 && (
                      <Badge variant="danger" icon={AlertTriangle} size="xs">
                        {guest.conflictsWith.length} conflict
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Data Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-cream/80 border-b border-royal-100 text-[11px] font-bold uppercase tracking-wider text-navy-500">
                  <th className="py-3.5 px-5">Guest</th>
                  <th className="py-3.5 px-4">Family Group</th>
                  <th className="py-3.5 px-4">RSVP</th>
                  <th className="py-3.5 px-4">Requirements</th>
                  <th className="py-3.5 px-4">Assigned Table</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-royal-50 text-sm">
                {filteredGuests.map((guest) => {
                  const fam = familyMap.get(guest.familyId);
                  const tbl = tableMap.get(guest.assignedTableId);
                  const rsvpMeta = RSVP_STATUS_META[guest.rsvpStatus] || RSVP_STATUS_META.pending;
                  return (
                    <tr
                      key={guest.id}
                      className="hover:bg-soft-lavender/[0.38] transition-colors group"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                            style={{ backgroundColor: fam?.color || '#7657E8' }}
                          >
                            {getInitials(guest.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-navy-900 truncate">{guest.name}</p>
                            <p className="text-xs text-navy-400 truncate">
                              {guest.email || guest.phone || `${guest.dietary} · ${guest.side}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {fam ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: fam.color }}
                            />
                            {fam.name}
                          </span>
                        ) : (
                          <span className="text-xs text-navy-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={rsvpMeta.variant} dot size="xs">
                          {rsvpMeta.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {guest.wheelchairRequired && (
                            <Badge variant="info" icon={Accessibility} size="xs">
                              Wheelchair
                            </Badge>
                          )}
                          {(guest.isElderly || guest.preferWarmArea) && (
                            <Badge variant="gold" icon={Flame} size="xs">
                              {guest.isElderly ? 'Elder · Warm' : 'Warm'}
                            </Badge>
                          )}
                          {(guest.conflictsWith || []).length > 0 && (
                            <Badge variant="danger" icon={AlertTriangle} size="xs">
                              {guest.conflictsWith.length} conflict{guest.conflictsWith.length > 1 ? 's' : ''}
                            </Badge>
                          )}
                          {!guest.wheelchairRequired &&
                            !guest.isElderly &&
                            !guest.preferWarmArea &&
                            !(guest.conflictsWith || []).length && (
                              <span className="text-xs text-navy-400">{guest.dietary}</span>
                            )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {tbl ? (
                          <Badge variant="royal" size="xs">
                            {tbl.name}
                          </Badge>
                        ) : (
                          <span className="text-xs text-navy-400">
                            {guest.rsvpStatus === 'declined' ? '—' : 'Not seated'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(guest)}
                            className="p-2 rounded-lg text-navy-500 hover:text-royal-700 hover:bg-soft-lavender transition-colors"
                            aria-label={`Edit ${guest.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(guest)}
                            className="p-2 rounded-lg text-navy-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            aria-label={`Delete ${guest.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      {/* Add / Edit Guest Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGuest ? 'Edit Guest Profile' : 'Add Wedding Guest'}
        subtitle="Capture RSVP details, accessibility needs, and conflict restrictions."
        size="lg"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="guest-form">
              {editingGuest ? 'Save Changes' : 'Add Guest'}
            </Button>
          </>
        }
      >
        <form id="guest-form" onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              placeholder="e.g., Ananya Sharma"
              value={form.name}
              error={formError}
              onChange={(e) => {
                setFormError('');
                setForm((f) => ({ ...f, name: e.target.value }));
              }}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="guest@example.com"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              label="Phone Number"
              placeholder="+91 98100 00000"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
            <Select
              label="Family Group"
              value={form.familyId}
              onChange={(e) => setForm((f) => ({ ...f, familyId: e.target.value }))}
              options={[
                { value: '', label: 'No family group' },
                ...activeEvent.families.map((f) => ({ value: f.id, label: f.name })),
              ]}
            />
            <Select
              label="Wedding Side"
              value={form.side}
              onChange={(e) => setForm((f) => ({ ...f, side: e.target.value }))}
              options={FAMILY_SIDES.map((s) => ({ value: s.id, label: s.label }))}
            />
            <Select
              label="RSVP Status"
              value={form.rsvpStatus}
              onChange={(e) => setForm((f) => ({ ...f, rsvpStatus: e.target.value }))}
              options={[
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'pending', label: 'Pending' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
            <Select
              label="Preferred Zone"
              value={form.preferredZone}
              onChange={(e) => setForm((f) => ({ ...f, preferredZone: e.target.value }))}
              options={TABLE_ZONES.map((z) => ({ value: z.id, label: z.label }))}
            />
            <Select
              label="Dietary Preference"
              value={form.dietary}
              onChange={(e) => setForm((f) => ({ ...f, dietary: e.target.value }))}
              options={[
                { value: 'Vegetarian', label: 'Vegetarian' },
                { value: 'Jain', label: 'Jain' },
                { value: 'Vegan', label: 'Vegan' },
                { value: 'Non-Veg', label: 'Non-Veg' },
              ]}
            />
          </div>

          <Select
            label="Manual Table Assignment (Optional)"
            value={form.assignedTableId}
            onChange={(e) => setForm((f) => ({ ...f, assignedTableId: e.target.value }))}
            options={[
              { value: '', label: 'Unassigned (let optimizer assign)' },
              ...activeEvent.tables.map((t) => ({
                value: t.id,
                label: `${t.name} (${t.capacity} seats${t.isWheelchairAccessible ? ' · Accessible' : ''}${t.isWarmArea ? ' · Warm' : ''})`,
              })),
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Toggle
              label="Wheelchair"
              description="Hard accessible seat"
              icon={Accessibility}
              checked={form.wheelchairRequired}
              onChange={(v) => setForm((f) => ({ ...f, wheelchairRequired: v }))}
            />
            <Toggle
              label="Elderly Guest"
              description="Senior comfort priority"
              icon={Users}
              checked={form.isElderly}
              onChange={(v) => setForm((f) => ({ ...f, isElderly: v, preferWarmArea: v ? true : f.preferWarmArea }))}
            />
            <Toggle
              label="Warm Area"
              description="Soft preference"
              icon={Flame}
              checked={form.preferWarmArea}
              onChange={(v) => setForm((f) => ({ ...f, preferWarmArea: v }))}
            />
          </div>

          {/* Conflict Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-navy-700 tracking-wide">
                Cannot Sit Together (Conflict Restrictions)
              </label>
              <span className="text-[11px] text-navy-400">
                {form.conflictsWith.length} selected
              </span>
            </div>
            <Input
              icon={Search}
              placeholder="Filter guests to add conflict rule..."
              inputClassName="py-2 text-xs"
              value={conflictSearch}
              onChange={(e) => setConflictSearch(e.target.value)}
            />
            <div className="max-h-32 overflow-y-auto rounded-xl border border-royal-100 bg-white p-2.5 flex flex-wrap gap-1.5">
              {activeEvent.guests
                .filter(
                  (g) =>
                    g.id !== editingGuest?.id &&
                    (!conflictSearch.trim() ||
                      g.name.toLowerCase().includes(conflictSearch.trim().toLowerCase()))
                )
                .map((g) => {
                  const selected = form.conflictsWith.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleConflictGuest(g.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-cream/60 text-navy-700 border-royal-100 hover:border-rose-300'
                      }`}
                    >
                      {selected ? '× ' : ''}
                      {g.name}
                    </button>
                  );
                })}
            </div>
          </div>

          <Textarea
            label="Notes & Special Requests"
            placeholder="Add any seating proximity notes or special hospitality requests..."
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
          />
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => {
          setImportModalOpen(false);
          setImportPreview([]);
          setImportError('');
        }}
        title="Import Guests from CSV"
        subtitle="Upload a CSV file to bulk-add guests and automatically create missing family groups."
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" icon={Download} onClick={handleDownloadTemplate}>
              Download Template
            </Button>
            <div className="flex-1" />
            <Button variant="secondary" size="sm" onClick={() => setImportModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={importPreview.length === 0} onClick={handleConfirmImport}>
              Import {importPreview.length > 0 ? `${importPreview.length} Guests` : ''}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFileSelected}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-royal-200 hover:border-royal-400 bg-soft-lavender/30 hover:bg-soft-lavender/60 transition-all p-8 text-center"
          >
            <FileSpreadsheet className="w-10 h-10 text-royal-500 mx-auto mb-2.5" />
            <p className="text-sm font-bold text-navy-900">Click to select a CSV file</p>
            <p className="text-xs text-navy-500 mt-1">
              Required column: <code className="text-royal-700 font-semibold">name</code> · Optional: email, family, side, rsvp_status, elderly, wheelchair, warm_area, dietary
            </p>
          </button>

          {importError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 font-medium">
              {importError}
            </div>
          )}

          {importPreview.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-navy-700">
                Preview ({importPreview.length} guests ready to import):
              </p>
              <div className="max-h-52 overflow-y-auto rounded-xl border border-royal-100 divide-y divide-royal-50 bg-white">
                {importPreview.slice(0, 12).map((g, i) => (
                  <div key={`${g.name}-${i}`} className="px-3.5 py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-navy-900">{g.name}</span>
                      {g.familyName && <span className="text-navy-400 ml-2">· {g.familyName}</span>}
                    </div>
                    <Badge variant={RSVP_STATUS_META[g.rsvpStatus]?.variant || 'neutral'} size="xs">
                      {g.rsvpStatus}
                    </Badge>
                  </div>
                ))}
                {importPreview.length > 12 && (
                  <p className="px-3.5 py-2 text-xs text-navy-400">
                    + {importPreview.length - 12} more rows
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteGuest(deleteTarget.id);
            showToast({ type: 'info', title: 'Guest Removed', message: `${deleteTarget.name} was deleted.` });
          }
        }}
        title="Remove Guest"
        message={`Remove ${deleteTarget?.name || 'this guest'} from the wedding list? Any conflict rules referencing them will also be cleared.`}
        confirmLabel="Remove Guest"
      />
    </div>
  );
}

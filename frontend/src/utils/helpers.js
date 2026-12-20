export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function daysUntil(isoDate) {
  if (!isoDate) return null;
  const target = new Date(isoDate);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function computeEventStats(eventData) {
  const guests = eventData?.guests || [];
  const tables = eventData?.tables || [];
  const families = eventData?.families || [];

  const totalGuests = guests.length;
  const confirmedGuests = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
  const pendingGuests = guests.filter((g) => g.rsvpStatus === 'pending').length;
  const declinedGuests = guests.filter((g) => g.rsvpStatus === 'declined').length;

  const activeGuests = guests.filter((g) => g.rsvpStatus !== 'declined');
  const assignedGuests = activeGuests.filter((g) => g.assignedTableId && tables.some((t) => t.id === g.assignedTableId)).length;
  const assignedConfirmed = guests.filter(
    (g) => g.rsvpStatus === 'confirmed' && g.assignedTableId && tables.some((t) => t.id === g.assignedTableId)
  ).length;
  const unassignedConfirmed = guests.filter(
    (g) => g.rsvpStatus === 'confirmed' && (!g.assignedTableId || !tables.some((t) => t.id === g.assignedTableId))
  ).length;

  const totalTables = tables.length;
  const totalCapacity = tables.reduce((sum, t) => sum + Number(t.capacity || 0), 0);
  const availableSeats = Math.max(0, totalCapacity - assignedGuests);

  const wheelchairGuests = activeGuests.filter((g) => g.wheelchairRequired).length;
  const elderlyGuests = activeGuests.filter((g) => g.isElderly).length;
  const warmAreaTables = tables.filter((t) => t.isWarmArea).length;
  const accessibleTables = tables.filter((t) => t.isWheelchairAccessible).length;
  const accessibleSeats = tables
    .filter((t) => t.isWheelchairAccessible)
    .reduce((sum, t) => sum + Number(t.capacity || 0), 0);

  const conflictPairs = new Set();
  guests.forEach((g) => {
    (g.conflictsWith || []).forEach((otherId) => {
      const pair = [g.id, otherId].sort().join('::');
      conflictPairs.add(pair);
    });
  });

  const completionPct = confirmedGuests > 0
    ? Math.round((assignedConfirmed / confirmedGuests) * 100)
    : 0;

  return {
    totalGuests,
    confirmedGuests,
    pendingGuests,
    declinedGuests,
    activeGuests: activeGuests.length,
    assignedGuests,
    assignedConfirmed,
    unassignedConfirmed,
    totalTables,
    totalCapacity,
    availableSeats,
    wheelchairGuests,
    elderlyGuests,
    warmAreaTables,
    accessibleTables,
    accessibleSeats,
    conflictCount: conflictPairs.size,
    familyCount: families.length,
    completionPct,
  };
}

export const TABLE_ZONES = [
  { id: 'main_stage', label: 'Main Stage View', color: '#7657E8' },
  { id: 'warm_indoor', label: 'Warm Indoor Wing', color: '#D6B56D' },
  { id: 'mandap_front', label: 'Mandap Front Row', color: '#EC4899' },
  { id: 'garden_breeze', label: 'Garden Breeze Terrace', color: '#10B981' },
  { id: 'dance_floor', label: 'Sangeet & Dance Floor', color: '#6366F1' },
  { id: 'quiet_lounge', label: 'Quiet Elders Lounge', color: '#0EA5E9' },
];

export const FAMILY_SIDES = [
  { id: 'bride', label: "Bride's Side" },
  { id: 'groom', label: "Groom's Side" },
  { id: 'mutual', label: 'Mutual Friends' },
];

export const RSVP_STATUS_META = {
  confirmed: { label: 'Confirmed', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  declined: { label: 'Declined', variant: 'danger' },
};

export const FAMILY_COLORS = [
  '#7657E8',
  '#D6B56D',
  '#0EA5E9',
  '#10B981',
  '#EC4899',
  '#F59E0B',
  '#6366F1',
  '#14B8A6',
];

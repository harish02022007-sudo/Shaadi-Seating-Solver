const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const detail =
      (typeof data === 'object' && data?.detail) ||
      (typeof data === 'string' && data) ||
      `Request failed with status ${res.status}`;
    const err = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  baseUrl: API_BASE,
  health: () => request('/api/health'),

  // Events
  listEvents: () => request('/api/events'),
  getEvent: (eventId) => request(`/api/events/${eventId}`),
  createEvent: (payload) =>
    request('/api/events', { method: 'POST', body: JSON.stringify(payload) }),
  updateEvent: (eventId, patch) =>
    request(`/api/events/${eventId}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  updateWeights: (eventId, weights) =>
    request(`/api/events/${eventId}/weights`, { method: 'PUT', body: JSON.stringify(weights) }),
  resetSeed: () => request('/api/events/reset-seed', { method: 'POST' }),

  // Guests
  listGuests: (eventId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.familyId) qs.set('familyId', params.familyId);
    if (params.rsvpStatus) qs.set('rsvpStatus', params.rsvpStatus);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/events/${eventId}/guests${suffix}`);
  },
  createGuest: (eventId, payload) =>
    request(`/api/events/${eventId}/guests`, { method: 'POST', body: JSON.stringify(payload) }),
  updateGuest: (eventId, guestId, patch) =>
    request(`/api/events/${eventId}/guests/${guestId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteGuest: (eventId, guestId) =>
    request(`/api/events/${eventId}/guests/${guestId}`, { method: 'DELETE' }),
  bulkImportGuests: (eventId, guests) =>
    request(`/api/events/${eventId}/guests/bulk-import`, {
      method: 'POST',
      body: JSON.stringify({ guests }),
    }),

  // Families
  createFamily: (eventId, payload) =>
    request(`/api/events/${eventId}/families`, { method: 'POST', body: JSON.stringify(payload) }),
  updateFamily: (eventId, familyId, patch) =>
    request(`/api/events/${eventId}/families/${familyId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteFamily: (eventId, familyId) =>
    request(`/api/events/${eventId}/families/${familyId}`, { method: 'DELETE' }),
  updateFamilyMembership: (eventId, guestId, familyId) =>
    request(`/api/events/${eventId}/families/membership`, {
      method: 'PUT',
      body: JSON.stringify({ guestId, familyId }),
    }),

  // Tables
  createTable: (eventId, payload) =>
    request(`/api/events/${eventId}/tables`, { method: 'POST', body: JSON.stringify(payload) }),
  updateTable: (eventId, tableId, patch) =>
    request(`/api/events/${eventId}/tables/${tableId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteTable: (eventId, tableId) =>
    request(`/api/events/${eventId}/tables/${tableId}`, { method: 'DELETE' }),

  // Restrictions
  listRestrictions: (eventId) => request(`/api/events/${eventId}/restrictions`),
  createRestriction: (eventId, payload) =>
    request(`/api/events/${eventId}/restrictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteRestriction: (eventId, restrictionId) =>
    request(`/api/events/${eventId}/restrictions/${restrictionId}`, { method: 'DELETE' }),

  // RSVP
  updateRsvp: (eventId, guestId, payload) =>
    request(`/api/events/${eventId}/rsvp/guests/${guestId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  registerLateGuest: (eventId, payload) =>
    request(`/api/events/${eventId}/rsvp/late-register`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listRsvpHistory: (eventId) => request(`/api/events/${eventId}/rsvp/history`),

  // Optimization (Phase 3 Google OR-Tools CP-SAT)
  optimizeSeating: (eventId, payload = {}) =>
    request(`/api/events/${eventId}/optimize`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reoptimizeSeating: (eventId, payload = {}) =>
    request(`/api/events/${eventId}/reoptimize`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  validateSeating: (eventId, payload = {}) =>
    request(`/api/events/${eventId}/validate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDiagnostics: (eventId, includePending = true) =>
    request(`/api/events/${eventId}/diagnostics?includePending=${includePending}`),
};

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_EVENTS, INITIAL_NOTIFICATIONS } from '../data/seedData';
import { api } from '../services/api';
import { computeEventStats, generateId } from '../utils/helpers';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [activeEventId, setActiveEventId] = useState(INITIAL_EVENTS[0].id);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [activePage, setActivePage] = useState('overview');

  const [apiStatus, setApiStatus] = useState('connecting'); // connecting | connected | offline
  const [apiInfo, setApiInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === activeEventId) || events[0],
    [events, activeEventId]
  );

  const stats = useMemo(
    () => activeEvent?.stats && apiStatus === 'connected' ? activeEvent.stats : computeEventStats(activeEvent),
    [activeEvent, apiStatus]
  );

  const addNotification = useCallback((notif) => {
    setNotifications((prev) => [
      {
        id: generateId('notif'),
        time: new Date().toISOString(),
        read: false,
        tone: 'info',
        ...notif,
      },
      ...prev,
    ]);
  }, []);

  const syncEventFromServer = useCallback(async (eventId) => {
    const detail = await api.getEvent(eventId);
    setEvents((prev) => {
      const exists = prev.some((e) => e.id === detail.id);
      if (exists) return prev.map((e) => (e.id === detail.id ? detail : e));
      return [...prev, detail];
    });
    return detail;
  }, []);

  const connectBackend = useCallback(async () => {
    setApiStatus('connecting');
    setLoading(true);
    try {
      const health = await api.health();
      setApiInfo(health);
      const summaries = await api.listEvents();
      if (summaries.length > 0) {
        const details = await Promise.all(summaries.map((s) => api.getEvent(s.id)));
        setEvents(details);
        setActiveEventId((curr) => (details.some((d) => d.id === curr) ? curr : details[0].id));
      }
      setApiStatus('connected');
    } catch {
      setApiStatus('offline');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    connectBackend();
  }, [connectBackend]);

  const mutateLocal = useCallback(
    (updater, activityEntry) => {
      setEvents((prev) =>
        prev.map((evt) => {
          if (evt.id !== activeEventId) return evt;
          const updated = updater(evt);
          if (!activityEntry) return updated;
          return {
            ...updated,
            activities: [
              { id: generateId('act'), timestamp: new Date().toISOString(), ...activityEntry },
              ...(updated.activities || []),
            ].slice(0, 30),
          };
        })
      );
    },
    [activeEventId]
  );

  // ---------------- Events ----------------
  const createEvent = useCallback(
    async (payload) => {
      if (apiStatus === 'connected') {
        const created = await api.createEvent({
          name: payload.name,
          couple: payload.couple || payload.name,
          date: payload.date || '2027-04-20',
          venue: payload.venue || 'TBD Venue',
          hallCapacity: Number(payload.hallCapacity) || 200,
          theme: payload.theme || 'Royal Lavender & Champagne Gold',
          ceremonyType: payload.ceremonyType || 'Wedding Reception',
        });
        setEvents((prev) => [...prev, created]);
        setActiveEventId(created.id);
        return created;
      }
      const newEvt = {
        id: generateId('evt'),
        name: payload.name,
        couple: payload.couple || payload.name,
        date: payload.date || '2027-04-20',
        venue: payload.venue || 'TBD Venue',
        hallCapacity: Number(payload.hallCapacity) || 200,
        theme: payload.theme || 'Royal Lavender & Champagne Gold',
        ceremonyType: payload.ceremonyType || 'Wedding Reception',
        optimizationStatus: 'draft',
        defaultWeights: { familyTogether: 100, grandparentsWarm: 85, friendsTogether: 60, preferredZone: 45, stabilityPenalty: 50 },
        families: [],
        tables: [],
        guests: [],
        restrictions: [],
        activities: [{ id: generateId('act'), type: 'event', message: `Created "${payload.name}"`, timestamp: new Date().toISOString() }],
      };
      setEvents((prev) => [...prev, newEvt]);
      setActiveEventId(newEvt.id);
      return newEvt;
    },
    [apiStatus]
  );

  const updateEvent = useCallback(
    async (patch) => {
      if (apiStatus === 'connected') {
        const updated = await api.updateEvent(activeEventId, patch);
        setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        return updated;
      }
      mutateLocal(
        (evt) => ({ ...evt, ...patch }),
        { type: 'settings', message: `Updated event details for "${patch.name || activeEvent.name}"` }
      );
      return null;
    },
    [apiStatus, activeEventId, activeEvent.name, mutateLocal]
  );

  const updateWeights = useCallback(
    async (weights) => {
      if (apiStatus === 'connected') {
        const updated = await api.updateWeights(activeEventId, weights);
        setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        return updated;
      }
      mutateLocal(
        (evt) => ({ ...evt, defaultWeights: { ...evt.defaultWeights, ...weights } }),
        { type: 'optimizer', message: 'Updated soft-constraint preference weights' }
      );
      return null;
    },
    [apiStatus, activeEventId, mutateLocal]
  );

  // ---------------- Guests ----------------
  const addGuest = useCallback(
    async (guest) => {
      const payload = {
        name: guest.name.trim(),
        email: guest.email || '',
        phone: guest.phone || '',
        familyId: guest.familyId || '',
        side: guest.side || 'bride',
        rsvpStatus: guest.rsvpStatus || 'pending',
        ageGroup: guest.isElderly ? 'elderly' : guest.ageGroup || 'adult',
        isElderly: Boolean(guest.isElderly),
        wheelchairRequired: Boolean(guest.wheelchairRequired),
        preferWarmArea: Boolean(guest.preferWarmArea),
        preferredZone: guest.preferredZone || 'main_stage',
        dietary: guest.dietary || 'Vegetarian',
        assignedTableId: guest.assignedTableId || null,
        conflictsWith: guest.conflictsWith || [],
        notes: guest.notes || '',
      };

      if (apiStatus === 'connected') {
        const created = await api.createGuest(activeEventId, payload);
        await syncEventFromServer(activeEventId);
        return created;
      }
      const localGuest = { id: generateId('g'), ...payload };
      mutateLocal((evt) => ({ ...evt, guests: [localGuest, ...evt.guests] }), {
        type: 'guest',
        message: `Added guest ${localGuest.name} (${localGuest.rsvpStatus})`,
      });
      return localGuest;
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const registerLateGuest = useCallback(
    async (guest) => {
      const payload = {
        name: guest.name.trim(),
        email: guest.email || '',
        phone: guest.phone || '',
        familyId: guest.familyId || '',
        side: guest.side || 'bride',
        rsvpStatus: guest.rsvpStatus || 'confirmed',
        isElderly: Boolean(guest.isElderly),
        wheelchairRequired: Boolean(guest.wheelchairRequired),
        preferWarmArea: Boolean(guest.preferWarmArea),
        dietary: guest.dietary || 'Vegetarian',
        notes: guest.notes || 'Added via late RSVP registration',
      };
      if (apiStatus === 'connected') {
        const created = await api.registerLateGuest(activeEventId, payload);
        await syncEventFromServer(activeEventId);
        return created;
      }
      const localGuest = { id: generateId('g'), ...payload, assignedTableId: null, conflictsWith: [] };
      mutateLocal(
        (evt) => ({
          ...evt,
          guests: [localGuest, ...evt.guests],
          rsvpHistory: [
            {
              id: generateId('rsvp'),
              guestId: localGuest.id,
              guestName: localGuest.name,
              previousStatus: 'none',
              newStatus: localGuest.rsvpStatus,
              changeType: 'late_registration',
              reason: localGuest.notes,
              timestamp: new Date().toISOString(),
            },
            ...(evt.rsvpHistory || []),
          ],
        }),
        { type: 'rsvp', message: `Late RSVP guest registered: ${localGuest.name}` }
      );
      return localGuest;
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const updateGuest = useCallback(
    async (guestId, patch) => {
      if (apiStatus === 'connected') {
        if (patch.rsvpStatus && Object.keys(patch).length === 1) {
          await api.updateRsvp(activeEventId, guestId, { rsvpStatus: patch.rsvpStatus });
        } else {
          await api.updateGuest(activeEventId, guestId, patch);
        }
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({
          ...evt,
          guests: evt.guests.map((g) => {
            if (g.id !== guestId) return g;
            const nextRsvp = patch.rsvpStatus ?? g.rsvpStatus;
            return {
              ...g,
              ...patch,
              assignedTableId: nextRsvp === 'declined' ? null : patch.assignedTableId ?? g.assignedTableId,
            };
          }),
        }),
        { type: patch.rsvpStatus ? 'rsvp' : 'guest', message: 'Updated guest record' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const deleteGuest = useCallback(
    async (guestId) => {
      if (apiStatus === 'connected') {
        await api.deleteGuest(activeEventId, guestId);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({
          ...evt,
          guests: evt.guests
            .filter((g) => g.id !== guestId)
            .map((g) => ({ ...g, conflictsWith: (g.conflictsWith || []).filter((id) => id !== guestId) })),
        }),
        { type: 'guest', message: 'Removed guest record' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const importGuestsBulk = useCallback(
    async (rows) => {
      if (apiStatus === 'connected') {
        const result = await api.bulkImportGuests(activeEventId, rows);
        await syncEventFromServer(activeEventId);
        addNotification({
          title: 'Guest CSV Imported',
          body: `Added ${result.addedCount} guest(s), skipped ${result.skippedDuplicates} duplicate(s).`,
          tone: 'success',
        });
        return result;
      }
      mutateLocal(
        (evt) => ({
          ...evt,
          guests: [
            ...rows.map((r) => ({ id: generateId('g'), ...r, assignedTableId: null, conflictsWith: [] })),
            ...evt.guests,
          ],
        }),
        { type: 'guest', message: `Imported ${rows.length} row(s) from CSV` }
      );
      return { addedCount: rows.length, skippedDuplicates: 0 };
    },
    [apiStatus, activeEventId, syncEventFromServer, addNotification, mutateLocal]
  );

  // ---------------- Families ----------------
  const addFamily = useCallback(
    async (payload) => {
      if (apiStatus === 'connected') {
        const created = await api.createFamily(activeEventId, payload);
        await syncEventFromServer(activeEventId);
        return created;
      }
      const fam = { id: generateId('fam'), ...payload };
      mutateLocal((evt) => ({ ...evt, families: [...evt.families, fam] }), {
        type: 'family',
        message: `Created family group "${fam.name}"`,
      });
      return fam;
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const updateFamily = useCallback(
    async (familyId, patch) => {
      if (apiStatus === 'connected') {
        await api.updateFamily(activeEventId, familyId, patch);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({ ...evt, families: evt.families.map((f) => (f.id === familyId ? { ...f, ...patch } : f)) }),
        { type: 'family', message: 'Updated family preferences' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const deleteFamily = useCallback(
    async (familyId) => {
      if (apiStatus === 'connected') {
        await api.deleteFamily(activeEventId, familyId);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({
          ...evt,
          families: evt.families.filter((f) => f.id !== familyId),
          guests: evt.guests.map((g) => (g.familyId === familyId ? { ...g, familyId: '' } : g)),
        }),
        { type: 'family', message: 'Deleted family group' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const assignGuestToFamily = useCallback(
    async (guestId, familyId) => {
      if (apiStatus === 'connected') {
        await api.updateFamilyMembership(activeEventId, guestId, familyId);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({ ...evt, guests: evt.guests.map((g) => (g.id === guestId ? { ...g, familyId } : g)) }),
        { type: 'family', message: 'Updated family membership' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  // ---------------- Tables ----------------
  const addTable = useCallback(
    async (payload) => {
      const nextNum =
        activeEvent.tables.reduce((max, t) => Math.max(max, Number(t.number) || 0), 0) + 1;
      const body = {
        name: payload.name.trim() || `Table ${nextNum}`,
        number: Number(payload.number) || nextNum,
        shape: payload.shape || 'round',
        capacity: Number(payload.capacity) || 8,
        zone: payload.zone || 'main_stage',
        isWarmArea: Boolean(payload.isWarmArea),
        isWheelchairAccessible: Boolean(payload.isWheelchairAccessible),
        position: {
          x: Math.min(92, Math.max(8, Number(payload.position?.x ?? 50))),
          y: Math.min(90, Math.max(12, Number(payload.position?.y ?? 50))),
        },
        notes: payload.notes || '',
      };

      if (apiStatus === 'connected') {
        const created = await api.createTable(activeEventId, body);
        await syncEventFromServer(activeEventId);
        return created;
      }
      const tbl = { id: generateId('tbl'), ...body };
      mutateLocal((evt) => ({ ...evt, tables: [...evt.tables, tbl] }), {
        type: 'table',
        message: `Added ${tbl.name}`,
      });
      return tbl;
    },
    [apiStatus, activeEventId, activeEvent.tables, syncEventFromServer, mutateLocal]
  );

  const updateTable = useCallback(
    async (tableId, patch) => {
      if (apiStatus === 'connected') {
        await api.updateTable(activeEventId, tableId, patch);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({ ...evt, tables: evt.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)) }),
        { type: 'table', message: 'Updated table configuration' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  const deleteTable = useCallback(
    async (tableId) => {
      if (apiStatus === 'connected') {
        await api.deleteTable(activeEventId, tableId);
        await syncEventFromServer(activeEventId);
        return;
      }
      mutateLocal(
        (evt) => ({
          ...evt,
          tables: evt.tables.filter((t) => t.id !== tableId),
          guests: evt.guests.map((g) => (g.assignedTableId === tableId ? { ...g, assignedTableId: null } : g)),
        }),
        { type: 'table', message: 'Removed table' }
      );
    },
    [apiStatus, activeEventId, syncEventFromServer, mutateLocal]
  );

  // ---------------- Restrictions ----------------
  const addRestriction = useCallback(
    async (payload) => {
      if (apiStatus === 'connected') {
        const created = await api.createRestriction(activeEventId, payload);
        await syncEventFromServer(activeEventId);
        return created;
      }
      return null;
    },
    [apiStatus, activeEventId, syncEventFromServer]
  );

  const deleteRestriction = useCallback(
    async (restrictionId) => {
      if (apiStatus === 'connected') {
        await api.deleteRestriction(activeEventId, restrictionId);
        await syncEventFromServer(activeEventId);
      }
    },
    [apiStatus, activeEventId, syncEventFromServer]
  );

  // ---------------- Optimization ----------------
  const runOptimization = useCallback(
    async ({ reoptimize = false, includePending = true, weights = null, timeLimitSeconds = 10 } = {}) => {
      if (apiStatus !== 'connected') {
        throw new Error('Connect the FastAPI backend to run the live Google OR-Tools CP-SAT solver.');
      }
      const payload = {
        includePending,
        preserveExisting: reoptimize,
        applyResult: true,
        timeLimitSeconds,
        ...(weights ? { weights } : {}),
      };
      const result = reoptimize
        ? await api.reoptimizeSeating(activeEventId, payload)
        : await api.optimizeSeating(activeEventId, payload);
      if (result.applied) {
        await syncEventFromServer(activeEventId);
      }
      return result;
    },
    [apiStatus, activeEventId, syncEventFromServer]
  );

  const validateCurrentPlan = useCallback(
    async (includePending = true) => {
      if (apiStatus !== 'connected') {
        throw new Error('Connect the FastAPI backend to validate constraints.');
      }
      return api.validateSeating(activeEventId, { includePending });
    },
    [apiStatus, activeEventId]
  );

  // Notifications & Reset
  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetDemoData = useCallback(async () => {
    if (apiStatus === 'connected') {
      const fresh = await api.resetSeed();
      setEvents(fresh);
      setActiveEventId(fresh[0].id);
      setNotifications(INITIAL_NOTIFICATIONS);
      return;
    }
    setEvents(INITIAL_EVENTS);
    setActiveEventId(INITIAL_EVENTS[0].id);
    setNotifications(INITIAL_NOTIFICATIONS);
  }, [apiStatus]);

  const value = {
    events,
    activeEvent,
    activeEventId,
    setActiveEventId,
    stats,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    activePage,
    setActivePage,
    apiStatus,
    apiInfo,
    loading,
    reconnectBackend: connectBackend,
    createEvent,
    updateEvent,
    updateWeights,
    addGuest,
    registerLateGuest,
    updateGuest,
    deleteGuest,
    importGuestsBulk,
    addFamily,
    updateFamily,
    deleteFamily,
    assignGuestToFamily,
    addTable,
    updateTable,
    deleteTable,
    addRestriction,
    deleteRestriction,
    runOptimization,
    validateCurrentPlan,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, CalendarDays, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export function SettingsPage() {
  const { activeEvent, updateEvent, resetDemoData } = useApp();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: activeEvent.name,
    couple: activeEvent.couple,
    date: activeEvent.date,
    venue: activeEvent.venue,
    hallCapacity: activeEvent.hallCapacity,
    ceremonyType: activeEvent.ceremonyType,
  });
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    setForm({
      name: activeEvent.name,
      couple: activeEvent.couple,
      date: activeEvent.date,
      venue: activeEvent.venue,
      hallCapacity: activeEvent.hallCapacity,
      ceremonyType: activeEvent.ceremonyType,
    });
  }, [activeEvent]);

  const handleSave = (e) => {
    e.preventDefault();
    updateEvent({ ...form, hallCapacity: Number(form.hallCapacity) || 200 });
    showToast({ type: 'success', title: 'Event Settings Saved', message: 'Changes updated across all pages.' });
  };

  const phases = [
    { num: 1, title: 'Foundation & Premium UI/UX', status: 'Complete' },
    { num: 2, title: 'FastAPI Backend & DynamoDB Schema', status: 'Complete' },
    { num: 3, title: 'Google OR-Tools CP-SAT Optimization Engine', status: 'Complete' },
    { num: 4, title: 'Interactive Drag-Drop & AWS Step Functions', status: 'Complete' },
    { num: 5, title: 'Analytics, RSVP Re-Opt & Final Polish', status: 'Complete' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Event & Platform Settings"
        subtitle="Manage active wedding details, review the 5-phase build roadmap, or reset local development data."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2" gradientBorder>
          <CardHeader
            icon={CalendarDays}
            title="Wedding Event Details"
            subtitle="Displayed across the dashboard header, hero banner, and exports."
          />
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Event Name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              <Input
                label="Couple Names"
                value={form.couple}
                onChange={(e) => setForm((f) => ({ ...f, couple: e.target.value }))}
              />
              <Input
                label="Wedding Date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              />
              <Input
                label="Ceremony Type"
                value={form.ceremonyType}
                onChange={(e) => setForm((f) => ({ ...f, ceremonyType: e.target.value }))}
              />
              <Input
                label="Venue"
                value={form.venue}
                onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              />
              <Input
                label="Maximum Hall Capacity"
                type="number"
                min="10"
                max="1000"
                value={form.hallCapacity}
                onChange={(e) => setForm((f) => ({ ...f, hallCapacity: e.target.value }))}
              />
            </div>
            <div className="pt-2 flex justify-end">
              <Button type="submit" icon={Save} size="sm">
                Save Event Details
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader icon={Layers} title="5-Phase Architecture" subtitle="Build progression status" />
            <div className="space-y-2.5">
              {phases.map((p) => (
                <div
                  key={p.num}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-cream/70 border border-royal-100/80 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-royal-600 mr-1.5">P{p.num}</span>
                    <span className="font-semibold text-navy-800">{p.title}</span>
                  </div>
                  <Badge
                    variant={
                      p.status === 'Complete'
                        ? 'success'
                        : p.status === 'Active'
                        ? 'royal'
                        : p.status === 'Next'
                        ? 'gold'
                        : 'neutral'
                    }
                    size="xs"
                  >
                    {p.status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card glass>
            <CardHeader
              icon={SettingsIcon}
              title="Development Data"
              subtitle="Phase 1 stores sample records in memory. FastAPI replaces this in Phase 2."
            />
            <Button
              variant="secondary"
              size="sm"
              icon={RotateCcw}
              className="w-full"
              onClick={() => setResetConfirmOpen(true)}
            >
              Reset Seed Data
            </Button>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetDemoData();
          showToast({ type: 'info', title: 'Data Reset', message: 'Restored initial development wedding events.' });
        }}
        title="Reset Sample Data"
        message="Restore both seeded wedding events to their initial state? Unsaved edits in memory will be replaced."
        confirmLabel="Reset Data"
        variant="primary"
      />
    </div>
  );
}

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { GuestsPage } from './pages/GuestsPage';
import { FamiliesPage } from './pages/FamiliesPage';
import { TablesPage } from './pages/TablesPage';
import { OptimizerPage } from './pages/OptimizerPage';
import { FloorPlanPage } from './pages/FloorPlanPage';
import { RsvpPage } from './pages/RsvpPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function PageRouter() {
  const { activePage } = useApp();

  switch (activePage) {
    case 'overview':
      return <OverviewPage />;
    case 'guests':
      return <GuestsPage />;
    case 'families':
      return <FamiliesPage />;
    case 'tables':
      return <TablesPage />;
    case 'optimizer':
      return <OptimizerPage />;
    case 'floorplan':
      return <FloorPlanPage />;
    case 'rsvp':
      return <RsvpPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <OverviewPage />;
  }
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <AppShell>
          <PageRouter />
        </AppShell>
      </AppProvider>
    </ToastProvider>
  );
}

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

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error, info) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#070914] text-[#F6F1E7] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E5C16A]/30 bg-[#11162A]/95 p-7 shadow-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C16A] mb-2">
              Shaadi Seating Solver
            </p>
            <h1 className="font-serif text-2xl font-semibold mb-2">Something went wrong</h1>
            <p className="text-sm text-slate-300 mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C5DF0] to-[#9B7BF7] text-white text-sm font-semibold hover:opacity-95 transition"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppProvider>
          <AppShell>
            <PageRouter />
          </AppShell>
        </AppProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

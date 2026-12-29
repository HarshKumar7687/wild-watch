import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import AppShell from './components/layout/AppShell.jsx';
import Login from './pages/Login.jsx';
import CommandCenter from './pages/CommandCenter.jsx';
import SanctuaryMapPage from './pages/SanctuaryMapPage.jsx';
import FeedingLogsPage from './pages/FeedingLogsPage.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import FleetManagerPage from './pages/FleetManagerPage.jsx';
import AidDashboard from './pages/AidDashboard.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell>
              <CommandCenter />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/map"
        element={
          <ProtectedRoute>
            <AppShell>
              <SanctuaryMapPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/feeding-logs"
        element={
          <ProtectedRoute>
            <AppShell>
              <FeedingLogsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/alerts"
        element={
          <ProtectedRoute>
            <AppShell>
              <AlertsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/aid-dashboard"
        element={
          <ProtectedRoute>
            <AppShell>
              <AidDashboard />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/fleet"
        element={
          <ProtectedRoute requireAdmin>
            <AppShell>
              <FleetManagerPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

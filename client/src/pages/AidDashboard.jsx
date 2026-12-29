import { useMemo, useState } from 'react';
import { MapPin, Radio, ShieldAlert, Shuffle } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import AlertCard from '../components/aid/AlertCard.jsx';
import { AVAILABILITY_META, formatCoords } from '../utils/formatters.js';

export default function AidDashboard() {
  const { user, updateCurrentUser } = useAuth();
  const { alerts, setAlerts } = useCameraFocus();
  const { pushToast } = useSocket();
  const [updating, setUpdating] = useState(false);

  const myActiveAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.status !== 'resolved' &&
          (a.assignedTeamId?._id === user?._id || a.assignedTeamId === user?._id)
      ),
    [alerts, user?._id]
  );

  const otherActiveAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.status !== 'resolved' &&
          a.assignedTeamId?._id !== user?._id &&
          a.assignedTeamId !== user?._id
      ),
    [alerts, user?._id]
  );

  const handleAvailability = async (nextStatus) => {
    setUpdating(true);
    try {
      const { data } = await api.patch('/teams/me/availability', { availability: nextStatus });
      updateCurrentUser({ availability: data.team.availability });
      pushToast({
        type: 'info',
        title: 'Status Updated',
        message: `You are now marked as ${nextStatus.toUpperCase()}.`,
        duration: 3000,
      });
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Update failed',
        message: err.response?.data?.message || 'Unable to change availability.',
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleSimulateGps = async () => {
    setUpdating(true);
    try {
      const [lng, lat] = user?.location?.coordinates || [86.2, 22.9];
      const nextLng = Number(Math.min(86.222, Math.max(86.185, lng + (Math.random() - 0.5) * 0.008)).toFixed(5));
      const nextLat = Number(Math.min(22.916, Math.max(22.884, lat + (Math.random() - 0.5) * 0.006)).toFixed(5));
      const { data } = await api.patch('/teams/me/location', { lng: nextLng, lat: nextLat });
      updateCurrentUser({ location: data.team.location, lastLocationUpdate: data.team.lastLocationUpdate });
      pushToast({
        type: 'success',
        title: 'GPS Pin Updated',
        message: `Patrol position synced: ${nextLat.toFixed(4)}° N, ${nextLng.toFixed(4)}° E`,
      });
    } catch {
      pushToast({ type: 'alert', title: 'GPS update failed', message: 'Try again shortly.' });
    } finally {
      setUpdating(false);
    }
  };

  const handleAlertUpdated = (updated) => {
    setAlerts((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
  };

  const availMeta = AVAILABILITY_META[user?.availability] || AVAILABILITY_META.available;

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* Unit Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 shadow-panel">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-drone/35 bg-drone/10 text-drone">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-ink">{user?.name}</h1>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${availMeta.badge}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${availMeta.dot}`} />
                {availMeta.label}
              </span>
            </div>
            <p className="mono-nums mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted">
              <span>{user?.teamCode || 'UNIT'} · {user?.sector}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-drone" />
                {formatCoords(user?.location?.coordinates)}
              </span>
            </p>
          </div>
        </div>

        {/* Own Availability Toggle + GPS Simulate */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-line bg-elevated p-0.5">
            {['available', 'busy', 'offline'].map((status) => (
              <button
                key={status}
                type="button"
                disabled={updating}
                onClick={() => handleAvailability(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition ${
                  user?.availability === status
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={updating}
            onClick={handleSimulateGps}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-2 text-xs font-medium text-ink transition hover:border-drone/50 hover:text-drone disabled:opacity-60"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Simulate Patrol GPS</span>
          </button>
        </div>
      </div>

      {/* My Assigned Alerts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldAlert className="h-4 w-4 text-aid" />
            Assigned to {user?.teamCode || 'My Unit'} ({myActiveAlerts.length})
          </h2>
        </div>

        {myActiveAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
            <p className="text-sm font-medium text-ink">Standing By — Zero Active Dispatches</p>
            <p className="mt-1 text-xs text-muted">
              Incoming alerts routed to your sector will chime and appear here in real time.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {myActiveAlerts.map((alert) => (
              <AlertCard key={alert._id} alert={alert} onUpdated={handleAlertUpdated} />
            ))}
          </div>
        )}
      </section>

      {/* Other Active Sanctuary Alerts */}
      {otherActiveAlerts.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-sm font-semibold text-muted">
            Other Active Alerts ({otherActiveAlerts.length})
          </h2>
          <div className="space-y-3">
            {otherActiveAlerts.map((alert) => (
              <AlertCard key={alert._id} alert={alert} onUpdated={handleAlertUpdated} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

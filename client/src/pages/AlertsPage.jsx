import { useMemo, useState } from 'react';
import { CheckCircle2, Siren } from 'lucide-react';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import AlertCard from '../components/aid/AlertCard.jsx';

export default function AlertsPage() {
  const { alerts, setAlerts, openSendAid, activeCameraId } = useCameraFocus();
  const [tab, setTab] = useState('active');

  const activeAlerts = useMemo(() => alerts.filter((a) => a.status !== 'resolved'), [alerts]);
  const resolvedAlerts = useMemo(() => alerts.filter((a) => a.status === 'resolved'), [alerts]);

  const list =
    tab === 'active' ? activeAlerts : tab === 'resolved' ? resolvedAlerts : alerts;

  const handleUpdated = (updated) => {
    setAlerts((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Aid Alerts &amp; Dispatch Log</h1>
          <p className="mt-0.5 text-xs text-muted">
            Real-time emergency dispatch queue sorted by priority, with live feed inspection and
            escalation controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openSendAid(activeCameraId)}
          className="inline-flex items-center gap-2 rounded-lg bg-aid px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-600"
        >
          <Siren className="h-4 w-4" />
          <span>New Aid Dispatch</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-line pb-3">
        {[
          { id: 'active', label: `Active (${activeAlerts.length})` },
          { id: 'resolved', label: `Resolved (${resolvedAlerts.length})` },
          { id: 'all', label: `All (${alerts.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              tab === item.id
                ? 'border-healthy/45 bg-healthy/15 text-healthy'
                : 'border-transparent bg-surface text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
          <CheckCircle2 className="h-8 w-8 text-healthy/80" />
          <p className="mt-3 text-sm font-semibold text-ink">
            {tab === 'active' ? 'All Clear — No Active Aid Alerts' : 'No alerts in this view'}
          </p>
          <p className="mt-1 text-xs text-muted">
            Trigger <strong>Send Aid</strong> from any camera feed or the top bar to test real-time
            GPS dispatch.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((alert) => (
            <AlertCard key={alert._id} alert={alert} onUpdated={handleUpdated} />
          ))}
        </div>
      )}
    </div>
  );
}

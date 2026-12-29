import { useEffect, useState } from 'react';
import { MapPin, Navigation, Radio, Shuffle, Siren } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import SanctuaryMap from '../components/map/SanctuaryMap.jsx';
import { AVAILABILITY_META, formatCoords, formatDistance } from '../utils/formatters.js';

export default function SanctuaryMapPage() {
  const { user, isAdmin } = useAuth();
  const { cameras, teams, activeCameraId, openSendAid, activeAlerts } = useCameraFocus();
  const { pushToast } = useSocket();
  const [nearestPreview, setNearestPreview] = useState(null);
  const [movingTeamId, setMovingTeamId] = useState(null);

  const focusedCam = cameras.find((c) => c._id === activeCameraId) || cameras[0] || null;

  // Keep live nearest-team readout updated as pins move
  useEffect(() => {
    if (!focusedCam?.location?.coordinates) return undefined;
    const [lng, lat] = focusedCam.location.coordinates;
    let cancelled = false;
    api
      .get('/teams/nearest', { params: { lng, lat } })
      .then(({ data }) => {
        if (!cancelled) setNearestPreview(data.nearest);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [focusedCam?._id, teams]);

  const handleMoveTeam = async (team, lng, lat) => {
    setMovingTeamId(team._id);
    try {
      const endpoint =
        team._id === user?._id ? '/teams/me/location' : `/teams/${team._id}/location`;
      await api.patch(endpoint, { lng, lat });
      pushToast({
        type: 'info',
        title: `GPS Updated · ${team.teamCode || team.name}`,
        message: `New pin: ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
        duration: 2800,
      });
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Location update failed',
        message: err.response?.data?.message || 'Unable to update GPS coordinates.',
      });
    } finally {
      setMovingTeamId(null);
    }
  };

  const simulatePatrolMove = (team) => {
    const [lng, lat] = team.location?.coordinates || [86.2, 22.9];
    const jitterLng = (Math.random() - 0.5) * 0.009;
    const jitterLat = (Math.random() - 0.5) * 0.007;
    const nextLng = Math.min(86.222, Math.max(86.185, lng + jitterLng));
    const nextLat = Math.min(22.916, Math.max(22.884, lat + jitterLat));
    handleMoveTeam(team, Number(nextLng.toFixed(5)), Number(nextLat.toFixed(5)));
  };

  const updateAvailability = async (team, availability) => {
    try {
      const endpoint =
        team._id === user?._id ? '/teams/me/availability' : `/teams/${team._id}/availability`;
      await api.patch(endpoint, { availability });
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Status change failed',
        message: err.response?.data?.message || 'Unable to update team availability.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-[1680px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Sanctuary Map</h1>
          <p className="mt-0.5 text-xs text-muted">
            Interactive GPS command map with enclosure zones, live patrolling drones, and draggable
            Aid Team pins to test dynamic nearest-team dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="mono-nums rounded-lg border border-line bg-surface px-2.5 py-1.5">
            {cameras.filter((c) => c.type === 'fixed').length} Fixed ·{' '}
            {cameras.filter((c) => c.type === 'drone').length} Drones · {activeAlerts.length} Active
            Dispatch
          </span>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* Main Leaflet Map */}
        <div className="xl:col-span-9">
          <SanctuaryMap heightClass="h-[620px]" onMoveTeam={handleMoveTeam} />
        </div>

        {/* Right Aid Teams & Live Nearest Calculator Panel */}
        <div className="flex flex-col gap-4 xl:col-span-3">
          {/* Active Focus Nearest Team Preview */}
          {focusedCam && (
            <div className="rounded-xl border border-line bg-surface p-4 shadow-panel">
              <p className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-muted">
                Live Dispatch Calculator
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{focusedCam.enclosureName}</p>
              <p className="mono-nums text-[10px] text-muted">
                {focusedCam.cameraCode} · {formatCoords(focusedCam.location?.coordinates)}
              </p>

              {nearestPreview ? (
                <div className="mt-3 rounded-lg border border-healthy/30 bg-healthy/10 p-3">
                  <p className="mono-nums text-[10px] uppercase text-healthy">Closest Available</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">{nearestPreview.name}</p>
                  <p className="mono-nums mt-0.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
                    <Navigation className="h-3 w-3 text-drone" />
                    {formatDistance(nearestPreview.distanceMeters)} · ETA ~
                    {nearestPreview.etaMinutes} min
                  </p>
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-aid/35 bg-aid/10 p-2.5 text-xs text-aid">
                  No Aid Teams currently available.
                </p>
              )}

              <button
                type="button"
                onClick={() => openSendAid(focusedCam._id)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-aid py-2 text-xs font-semibold text-white transition hover:bg-red-600"
              >
                <Siren className="h-3.5 w-3.5" />
                Dispatch to {focusedCam.cameraCode}
              </button>
            </div>
          )}

          {/* Aid Team Roster with Simulate Patrol Move */}
          <div className="flex-1 rounded-xl border border-line bg-surface p-4 shadow-panel">
            <div className="flex items-center justify-between">
              <p className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-muted">
                Aid Team GPS Roster
              </p>
              <Radio className="h-3.5 w-3.5 text-drone" />
            </div>

            <div className="mt-3 space-y-3">
              {teams.map((team) => {
                const isOwn = user?._id === team._id;
                const canControl = isAdmin || isOwn;
                const meta = AVAILABILITY_META[team.availability] || AVAILABILITY_META.offline;

                return (
                  <div
                    key={team._id}
                    className={`rounded-lg border p-3 ${
                      isOwn ? 'border-drone/45 bg-drone/5' : 'border-line bg-elevated/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {team.name}
                          {isOwn ? ' (You)' : ''}
                        </p>
                        <p className="mono-nums text-[10px] text-muted">{team.sector}</p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>

                    <p className="mono-nums mt-2 flex items-center gap-1 text-[10px] text-muted">
                      <MapPin className="h-3 w-3 text-drone" />
                      {formatCoords(team.location?.coordinates)}
                    </p>

                    {canControl && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <select
                          value={team.availability}
                          onChange={(e) => updateAvailability(team, e.target.value)}
                          className="rounded-md border border-line bg-surface px-2 py-1 text-[10.5px] text-ink focus:outline-none"
                        >
                          <option value="available">Available</option>
                          <option value="busy">Busy</option>
                          <option value="offline">Offline</option>
                        </select>

                        <button
                          type="button"
                          disabled={movingTeamId === team._id}
                          onClick={() => simulatePatrolMove(team)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[10.5px] font-medium text-ink transition hover:border-drone/50 hover:text-drone disabled:opacity-60"
                        >
                          <Shuffle className="h-3 w-3" />
                          <span>Simulate Move</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[10.5px] text-muted">
              Tip: {isAdmin ? 'Admin can drag any team pin' : 'Drag your own pin'} directly on the
              map to test nearest-team routing changes live.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

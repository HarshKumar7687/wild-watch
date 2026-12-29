import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import { Flame, Maximize2, Siren } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import VideoFeedCanvas from '../camera/VideoFeedCanvas.jsx';
import { formatDistance } from '../../utils/formatters.js';

const SANCTUARY_CENTER = [22.9, 86.2];

function toLatLng(coords) {
  if (!Array.isArray(coords) || coords.length !== 2) return SANCTUARY_CENTER;
  return [coords[1], coords[0]];
}

function createCameraIcon(cam, hasAlert) {
  const isDrone = cam.type === 'drone';
  const color = hasAlert ? '#EF4444' : isDrone ? '#06B6D4' : '#22C55E';
  const svg = isDrone
    ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="${color}" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M5 5l3 3M19 5l-3 3M5 19l3-3M19 19l-3-3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg>`
    : `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${color}" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`;

  return L.divIcon({
    className: 'ww-marker',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:10px;background:rgba(11,16,14,0.92);border:2px solid ${color};box-shadow:0 4px 14px rgba(0,0,0,0.45);">${svg}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

function createTeamIcon(team, isOwn) {
  const color =
    team.availability === 'available'
      ? '#22C55E'
      : team.availability === 'busy'
        ? '#F59E0B'
        : '#6B7280';

  const code = (team.teamCode || 'TM').slice(0, 3);
  return L.divIcon({
    className: 'ww-marker',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-6px);">
      <div style="display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:9999px;background:#0F1714;border:2px solid ${color};box-shadow:0 6px 16px rgba(0,0,0,0.5);${isOwn ? 'outline:2px solid rgba(6,182,212,0.55);outline-offset:2px;' : ''}">
        <span style="width:7px;height:7px;border-radius:9999px;background:${color};display:inline-block;"></span>
        <span style="font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;color:#EEF2EF;letter-spacing:0.04em;">${code}</span>
      </div>
    </div>`,
    iconSize: [68, 28],
    iconAnchor: [34, 14],
    popupAnchor: [0, -16],
  });
}

function ResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(id);
  }, [map]);
  return null;
}

function CameraPopupContent({ camera }) {
  const { openFullscreen, openSendAid, getThermalSetting, setThermalForCamera } = useCameraFocus();
  const thermal = getThermalSetting(camera._id);

  return (
    <div className="w-[260px] overflow-hidden rounded-xl">
      <VideoFeedCanvas
        camera={camera}
        thermalEnabled={thermal.enabled}
        palette={thermal.palette}
        compact
        registerForSnapshot={false}
        onClick={() => openFullscreen(camera._id)}
      />
      <div className="space-y-2 p-3">
        <div>
          <p className="text-xs font-semibold text-ink">{camera.enclosureName}</p>
          <p className="mono-nums text-[10px] text-muted">
            {camera.cameraCode} · {camera.species}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setThermalForCamera(camera._id, { enabled: !thermal.enabled })}
            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
              thermal.enabled
                ? 'border-amberops/50 bg-amberops/15 text-amberops'
                : 'border-line bg-elevated text-ink'
            }`}
          >
            <Flame className="h-3 w-3" />
            {thermal.enabled ? 'Thermal On' : 'Thermal'}
          </button>
          <button
            type="button"
            onClick={() => openFullscreen(camera._id)}
            className="inline-flex items-center justify-center rounded-lg border border-line bg-elevated p-1.5 text-ink"
            title="Enlarge Fullscreen"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openSendAid(camera._id)}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-aid px-2.5 py-1.5 text-[11px] font-semibold text-white"
          >
            <Siren className="h-3 w-3" />
            Aid
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SanctuaryMap({ heightClass = 'h-[580px]', onMoveTeam }) {
  const { isDark } = useTheme();
  const { user, isAdmin } = useAuth();
  const { cameras, teams, activeAlerts, setActiveCameraId } = useCameraFocus();

  // Animate patrolling drone markers smoothly along patrolPath polylines
  const [droneTick, setDroneTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setDroneTick((t) => t + 0.015), 250);
    return () => clearInterval(id);
  }, []);

  const alertCameraIds = useMemo(
    () => new Set(activeAlerts.map((a) => String(a.cameraId?._id || a.cameraId))),
    [activeAlerts]
  );

  const getDronePos = (cam) => {
    const path = cam.droneTelemetry?.patrolPath;
    if (!Array.isArray(path) || path.length < 2) {
      return toLatLng(cam.location?.coordinates);
    }
    const segCount = path.length;
    const progress = (droneTick * 1.4 + (cam.cameraCode === 'DRN-02' ? 2.5 : 0)) % segCount;
    const idx = Math.floor(progress);
    const nextIdx = (idx + 1) % segCount;
    const frac = progress - idx;
    const a = path[idx];
    const b = path[nextIdx];
    const lng = a[0] + (b[0] - a[0]) * frac;
    const lat = a[1] + (b[1] - a[1]) * frac;
    return [lat, lng];
  };

  const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-line ${heightClass}`}>
      <MapContainer
        center={SANCTUARY_CENTER}
        zoom={14}
        scrollWheelZoom
        className="wildwatch-map h-full w-full"
      >
        <ResizeWatcher />
        <TileLayer
          key={isDark ? 'osm-dark' : 'osm-light'}
          url={tileUrl}
          attribution='&copy; OpenStreetMap contributors'
          maxZoom={19}
        />

        {/* Enclosure Polygons */}
        {cameras.map((cam) => {
          if (!Array.isArray(cam.enclosurePolygon) || cam.enclosurePolygon.length < 3) return null;
          const positions = cam.enclosurePolygon.map(toLatLng);
          const hasAlert = alertCameraIds.has(String(cam._id));
          const isFed = Boolean(cam.todayFeeding?.isFed);
          const color = hasAlert ? '#EF4444' : isFed ? '#22C55E' : '#F59E0B';

          return (
            <Polygon
              key={`poly-${cam._id}`}
              positions={positions}
              pathOptions={{
                color,
                weight: hasAlert ? 2.4 : 1.4,
                fillColor: color,
                fillOpacity: hasAlert ? 0.22 : 0.11,
                dashArray: hasAlert ? '5 4' : undefined,
              }}
              eventHandlers={{
                click: () => setActiveCameraId(cam._id),
              }}
            >
              <Tooltip sticky>
                <div className="mono-nums text-[10px]">
                  <strong>{cam.enclosureName}</strong> · {cam.species} ·{' '}
                  {hasAlert ? 'ACTIVE ALERT' : isFed ? 'FED' : 'PENDING FEED'}
                </div>
              </Tooltip>
            </Polygon>
          );
        })}

        {/* Drone Patrol Polylines */}
        {cameras
          .filter((c) => c.type === 'drone' && c.droneTelemetry?.patrolPath?.length >= 2)
          .map((drone) => (
            <Polyline
              key={`path-${drone._id}`}
              positions={[...drone.droneTelemetry.patrolPath, drone.droneTelemetry.patrolPath[0]].map(
                toLatLng
              )}
              pathOptions={{
                color: '#06B6D4',
                weight: 1.5,
                dashArray: '4 7',
                opacity: 0.72,
              }}
            />
          ))}

        {/* Active Dispatch Vectors (Assigned Aid Team -> Incident Enclosure) */}
        {activeAlerts.map((alert) => {
          const teamId = alert.assignedTeamId?._id || alert.assignedTeamId;
          const teamObj = teams.find((t) => t._id === teamId) || alert.assignedTeamId;
          if (!teamObj?.location?.coordinates || !alert.location?.coordinates) return null;
          const from = toLatLng(teamObj.location.coordinates);
          const to = toLatLng(alert.location.coordinates);
          return (
            <Polyline
              key={`dispatch-${alert._id}`}
              positions={[from, to]}
              pathOptions={{
                color: alert.severity === 'critical' ? '#EF4444' : '#F59E0B',
                weight: 3,
                dashArray: '8 6',
                className: 'dispatch-line-anim',
              }}
            >
              <Tooltip permanent direction="center">
                <span className="mono-nums text-[10px] font-semibold">
                  {alert.alertCode} · {formatDistance(alert.distanceMeters)} · ~{alert.etaMinutes}m
                </span>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Camera & Drone Markers */}
        {cameras.map((cam) => {
          const pos = cam.type === 'drone' ? getDronePos(cam) : toLatLng(cam.location?.coordinates);
          const hasAlert = alertCameraIds.has(String(cam._id));
          return (
            <Marker
              key={`cam-${cam._id}`}
              position={pos}
              icon={createCameraIcon(cam, hasAlert)}
              eventHandlers={{
                click: () => setActiveCameraId(cam._id),
              }}
            >
              <Popup maxWidth={280}>
                <CameraPopupContent camera={cam} />
              </Popup>
              <Tooltip direction="top" offset={[0, -14]}>
                <span className="mono-nums text-[10px]">
                  {cam.cameraCode} · {cam.enclosureName}
                  {cam.type === 'drone' && cam.droneTelemetry
                    ? ` (ALT ${cam.droneTelemetry.altitudeM}m · ${cam.droneTelemetry.battery}%)`
                    : ''}
                </span>
              </Tooltip>
            </Marker>
          );
        })}

        {/* Draggable Aid Team GPS Markers */}
        {teams.map((team) => {
          const pos = toLatLng(team.location?.coordinates);
          const isOwn = user?._id === team._id;
          const canDrag = isAdmin || isOwn;

          return (
            <Marker
              key={`team-${team._id}`}
              position={pos}
              icon={createTeamIcon(team, isOwn)}
              draggable={canDrag}
              eventHandlers={{
                dragend: (e) => {
                  const latLng = e.target.getLatLng();
                  onMoveTeam?.(team, latLng.lng, latLng.lat);
                },
              }}
            >
              <Popup>
                <div className="p-3 text-xs">
                  <p className="font-semibold text-ink">{team.name}</p>
                  <p className="mono-nums mt-0.5 text-[10px] text-muted">
                    {team.teamCode} · {team.sector}
                  </p>
                  <p className="mt-1.5 text-[11px] capitalize text-ink/90">
                    Status: <strong>{team.availability}</strong>
                  </p>
                  <p className="mono-nums mt-1 text-[10px] text-muted">
                    {pos[0].toFixed(4)}° N, {pos[1].toFixed(4)}° E
                  </p>
                  {canDrag && (
                    <p className="mt-2 rounded bg-elevated px-2 py-1 text-[10px] text-drone">
                      Drag this pin to simulate GPS movement
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Subtle Map Legend overlay */}
      <div className="glass-panel pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-lg border border-line px-3 py-1.5 text-[10.5px] text-ink">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-healthy" /> Fed / Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amberops" /> Pending Feed / Busy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-drone" /> Patrol Drone
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-aid" /> Active Aid Alert
        </span>
      </div>
    </div>
  );
}

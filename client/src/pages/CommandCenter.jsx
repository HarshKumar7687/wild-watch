import { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Radio,
  Search,
  Siren,
} from 'lucide-react';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import CameraCard from '../components/camera/CameraCard.jsx';

const FILTER_CHIPS = [
  { id: 'all', label: 'All Feeds' },
  { id: 'fixed', label: 'Fixed Cameras' },
  { id: 'drone', label: 'Drones' },
  { id: 'unfed', label: 'Unfed Today' },
  { id: 'alerts', label: 'Active Alerts' },
  { id: 'night', label: 'Night / Thermal' },
];

const GRID_DENSITIES = [
  { id: 'auto', label: 'Auto', cls: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4' },
  { id: '2x2', label: '2×2', cls: 'grid-cols-1 md:grid-cols-2' },
  { id: '3x2', label: '3×2', cls: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' },
  { id: '4x2', label: '4×2', cls: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' },
];

export default function CommandCenter() {
  const { cameras, activeAlerts, getThermalSetting, loadingData } = useCameraFocus();
  const [activeFilter, setActiveFilter] = useState('all');
  const [density, setDensity] = useState('auto');
  const [search, setSearch] = useState('');

  const alertCameraIds = useMemo(
    () => new Set(activeAlerts.map((a) => String(a.cameraId?._id || a.cameraId))),
    [activeAlerts]
  );

  const kpis = useMemo(() => {
    const onlineCameras = cameras.filter((c) => c.type === 'fixed' && c.status === 'online').length;
    const dronesAirborne = cameras.filter((c) => c.type === 'drone' && c.status === 'online').length;
    const fedToday = cameras.filter((c) => c.todayFeeding?.isFed).length;
    const pendingFeed = cameras.length - fedToday;
    return {
      onlineCameras,
      dronesAirborne,
      fedToday,
      total: cameras.length,
      pendingFeed,
      activeAlerts: activeAlerts.length,
    };
  }, [cameras, activeAlerts]);

  const filteredCameras = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cameras.filter((cam) => {
      if (q) {
        const hay = `${cam.cameraCode} ${cam.name} ${cam.enclosureName} ${cam.species} ${cam.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      switch (activeFilter) {
        case 'fixed':
          return cam.type === 'fixed';
        case 'drone':
          return cam.type === 'drone';
        case 'unfed':
          return !cam.todayFeeding?.isFed;
        case 'alerts':
          return alertCameraIds.has(String(cam._id));
        case 'night':
          return cam.lightingMode === 'night' || getThermalSetting(cam._id).enabled;
        default:
          return true;
      }
    });
  }, [cameras, search, activeFilter, alertCameraIds, getThermalSetting]);

  const gridCls =
    GRID_DENSITIES.find((d) => d.id === density)?.cls || GRID_DENSITIES[0].cls;

  return (
    <div className="mx-auto max-w-[1680px] space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Monitoring Wall</h1>
          <p className="mt-0.5 text-xs text-muted">
            Click any live tile to enlarge fullscreen · Toggle Thermal Mode below each night feed
            for crisp heat signatures.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => setActiveFilter('fixed')}
          className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-left shadow-panel transition hover:border-healthy/40"
        >
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
              Cameras Online
            </p>
            <p className="mono-nums mt-1 text-2xl font-semibold text-ink">{kpis.onlineCameras}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-healthy/25 bg-healthy/10 text-healthy">
            <Camera className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('drone')}
          className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-left shadow-panel transition hover:border-drone/40"
        >
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
              Drones Airborne
            </p>
            <p className="mono-nums mt-1 text-2xl font-semibold text-ink">{kpis.dronesAirborne}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-drone/25 bg-drone/10 text-drone">
            <Radio className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-left shadow-panel transition hover:border-healthy/40"
        >
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">Fed Today</p>
            <p className="mono-nums mt-1 text-2xl font-semibold text-healthy">
              {kpis.fedToday}
              <span className="text-sm font-normal text-muted"> / {kpis.total}</span>
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-healthy/25 bg-healthy/10 text-healthy">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('unfed')}
          className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-left shadow-panel transition hover:border-amberops/40"
        >
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
              Pending Feeding
            </p>
            <p className="mono-nums mt-1 text-2xl font-semibold text-amberops">
              {kpis.pendingFeed}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amberops/25 bg-amberops/10 text-amberops">
            <Clock className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('alerts')}
          className="col-span-2 flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-left shadow-panel transition hover:border-aid/45 sm:col-span-1"
        >
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
              Active Aid Alerts
            </p>
            <p
              className={`mono-nums mt-1 text-2xl font-semibold ${
                kpis.activeAlerts > 0 ? 'text-aid' : 'text-ink'
              }`}
            >
              {kpis.activeAlerts}
            </p>
          </div>
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
              kpis.activeAlerts > 0
                ? 'border-aid/40 bg-aid/15 text-aid ops-pulse'
                : 'border-line bg-elevated text-muted'
            }`}
          >
            <Siren className="h-4 w-4" />
          </div>
        </button>
      </div>

      {/* Filter Chips + Search + Grid Density */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 shadow-panel">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveFilter(chip.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                activeFilter === chip.id
                  ? 'border-healthy/50 bg-healthy/15 text-healthy'
                  : 'border-transparent bg-elevated text-muted hover:text-ink'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search camera, species..."
              className="w-48 rounded-lg border border-line bg-elevated/60 py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/50 focus:outline-none sm:w-56"
            />
          </div>

          <div className="hidden items-center gap-1 rounded-lg border border-line bg-elevated p-0.5 sm:flex">
            <LayoutGrid className="mx-1.5 h-3.5 w-3.5 text-muted" />
            {GRID_DENSITIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDensity(d.id)}
                className={`mono-nums rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                  density === d.id
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Multi-Camera Grid */}
      {loadingData && cameras.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-line bg-surface">
          <p className="mono-nums text-xs text-muted">Loading enclosure feeds...</p>
        </div>
      ) : filteredCameras.length === 0 ? (
        <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface p-6 text-center">
          <p className="text-sm font-medium text-ink">No matching feeds</p>
          <p className="mt-1 text-xs text-muted">
            Adjust the search or filter chips to view all sanctuary cameras and drones.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setSearch('');
            }}
            className="mt-3 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink hover:border-healthy/40"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className={`grid gap-4 ${gridCls}`}>
          {filteredCameras.map((camera) => (
            <CameraCard
              key={camera._id}
              camera={camera}
              hasActiveAlert={alertCameraIds.has(String(camera._id))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

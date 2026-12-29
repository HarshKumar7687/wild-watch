import { AlertTriangle, Maximize2, Radio, Siren } from 'lucide-react';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { formatCoords } from '../../utils/formatters.js';
import VideoFeedCanvas from './VideoFeedCanvas.jsx';
import ThermalControls from './ThermalControls.jsx';
import FeedingToggleBar from './FeedingToggleBar.jsx';

export default function CameraCard({ camera, hasActiveAlert = false }) {
  const {
    activeCameraId,
    setActiveCameraId,
    openFullscreen,
    getThermalSetting,
    setThermalForCamera,
    anomalousMap,
    toggleAnomalous,
    openSendAid,
    toggleCameraLighting,
  } = useCameraFocus();

  const isFocused = activeCameraId === camera._id;
  const thermal = getThermalSetting(camera._id);
  const isAnomalous = Boolean(anomalousMap[camera._id]);

  return (
    <article
      onMouseEnter={() => setActiveCameraId(camera._id)}
      onClick={() => setActiveCameraId(camera._id)}
      className={`flex flex-col overflow-hidden rounded-xl border bg-surface shadow-panel transition ${
        hasActiveAlert
          ? 'border-aid/70'
          : isFocused
            ? 'border-healthy/55'
            : 'border-line hover:border-line/80'
      }`}
    >
      {/* Live Canvas Video Tile — click to enlarge fullscreen */}
      <div className="relative">
        <VideoFeedCanvas
          camera={camera}
          thermalEnabled={thermal.enabled}
          palette={thermal.palette}
          showMotion={thermal.showMotion}
          anomalous={isAnomalous}
          compact
          onClick={() => openFullscreen(camera._id)}
        />
        {hasActiveAlert && (
          <div className="pointer-events-none absolute bottom-2 left-2 z-20 inline-flex items-center gap-1 rounded-md border border-aid/60 bg-aid/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            <AlertTriangle className="h-3 w-3" /> Active Alert
          </div>
        )}
      </div>

      {/* Header meta row */}
      <div className="flex items-start justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {camera.type === 'drone' && <Radio className="h-3.5 w-3.5 shrink-0 text-drone" />}
            <h3 className="truncate text-sm font-semibold text-ink">{camera.enclosureName}</h3>
          </div>
          <p className="mono-nums mt-0.5 truncate text-[10.5px] text-muted">
            {camera.zone} · {formatCoords(camera.location?.coordinates)}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openFullscreen(camera._id);
          }}
          className="rounded-lg border border-line bg-elevated p-1.5 text-muted transition hover:border-healthy/40 hover:text-ink"
          title="Open Fullscreen View"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Directly underneath the video: Thermal Mode + Day/Night + Anomaly demo + Send Aid */}
      <div className="flex flex-col gap-2.5 px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ThermalControls
            compact
            enabled={thermal.enabled}
            palette={thermal.palette}
            showMotion={thermal.showMotion}
            lightingMode={camera.lightingMode}
            onToggleThermal={() =>
              setThermalForCamera(camera._id, { enabled: !thermal.enabled })
            }
            onToggleLighting={() => toggleCameraLighting(camera._id)}
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleAnomalous(camera._id);
              }}
              className={`rounded-lg border px-2 py-1.5 text-[10px] font-medium transition ${
                isAnomalous
                  ? 'border-aid/50 bg-aid/15 text-aid'
                  : 'border-line bg-elevated text-muted hover:text-ink'
              }`}
              title="Simulate sluggish / anomalous animal movement for demo testing"
            >
              {isAnomalous ? 'Stop Sim' : 'Sim Alert'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openSendAid(camera._id);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-aid/50 bg-aid/10 px-2 py-1.5 text-[10.5px] font-semibold text-aid transition hover:bg-aid hover:text-white"
              title="Dispatch nearest Aid Team to this enclosure"
            >
              <Siren className="h-3 w-3" />
              <span>Aid</span>
            </button>
          </div>
        </div>

        {/* Daily Feeding Check directly underneath */}
        <div className="border-t border-line/80 pt-2.5">
          <FeedingToggleBar camera={camera} />
        </div>
      </div>
    </article>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Radio,
  Siren,
  X,
} from 'lucide-react';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { formatCoords } from '../../utils/formatters.js';
import VideoFeedCanvas from './VideoFeedCanvas.jsx';
import ThermalControls from './ThermalControls.jsx';
import FeedingToggleBar from './FeedingToggleBar.jsx';

export default function FullscreenFeedModal() {
  const {
    cameras,
    fullscreenCameraId,
    openFullscreen,
    closeFullscreen,
    getThermalSetting,
    setThermalForCamera,
    anomalousMap,
    toggleAnomalous,
    openSendAid,
    toggleCameraLighting,
  } = useCameraFocus();
  const { pushToast } = useSocket();
  const feedRef = useRef(null);
  const [clock, setClock] = useState(() => new Date());

  const currentIdx = cameras.findIndex((c) => c._id === fullscreenCameraId);
  const camera = currentIdx >= 0 ? cameras[currentIdx] : null;

  useEffect(() => {
    if (!camera) return undefined;
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, [camera]);

  // Keyboard shortcuts: Esc exit, Left/Right navigate, T toggle thermal
  useEffect(() => {
    if (!camera) return undefined;
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        closeFullscreen();
      } else if (e.key === 'ArrowRight' && cameras.length > 1) {
        const next = cameras[(currentIdx + 1) % cameras.length];
        openFullscreen(next._id);
      } else if (e.key === 'ArrowLeft' && cameras.length > 1) {
        const prev = cameras[(currentIdx - 1 + cameras.length) % cameras.length];
        openFullscreen(prev._id);
      } else if (e.key === 't' || e.key === 'T') {
        const t = getThermalSetting(camera._id);
        setThermalForCamera(camera._id, { enabled: !t.enabled });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [camera, cameras, currentIdx, closeFullscreen, openFullscreen, getThermalSetting, setThermalForCamera]);

  if (!camera) return null;

  const thermal = getThermalSetting(camera._id);
  const isAnomalous = Boolean(anomalousMap[camera._id]);

  const handlePrev = () => {
    if (cameras.length < 2) return;
    const prev = cameras[(currentIdx - 1 + cameras.length) % cameras.length];
    openFullscreen(prev._id);
  };

  const handleNext = () => {
    if (cameras.length < 2) return;
    const next = cameras[(currentIdx + 1) % cameras.length];
    openFullscreen(next._id);
  };

  const handleSnapshot = () => {
    const dataUrl = feedRef.current?.captureSnapshot();
    if (!dataUrl) {
      pushToast({ type: 'alert', title: 'Snapshot failed', message: 'Unable to capture frame right now.' });
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${camera.cameraCode}-${thermal.enabled ? 'thermal' : 'visual'}-${Date.now()}.jpg`;
    link.click();
    pushToast({
      type: 'success',
      title: 'Snapshot Captured',
      message: `Saved ${camera.cameraCode} (${thermal.enabled ? thermal.palette : 'visual'}) frame.`,
      duration: 3000,
    });
  };

  return (
    <div className="fixed inset-0 z-[1000] flex h-screen w-screen flex-col bg-[#070B09]">
      {/* Main Fullscreen Live Feed Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#050807]">
        <div className="relative flex h-full w-full items-center justify-center">
          <div className="max-h-full w-full max-w-[1680px]">
            <VideoFeedCanvas
              ref={feedRef}
              camera={camera}
              thermalEnabled={thermal.enabled}
              palette={thermal.palette}
              showMotion={thermal.showMotion}
              anomalous={isAnomalous}
              highRes
              registerForSnapshot
            />
          </div>
        </div>

        {/* Unobtrusive Top Overlay Info Bar */}
        <div className="pointer-events-none absolute left-4 right-4 top-4 z-30 flex items-start justify-between gap-4">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#0B100E]/75 px-3.5 py-2 backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              {camera.type === 'drone' ? (
                <Radio className="h-3.5 w-3.5 text-drone" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-aid ops-pulse" />
              )}
              {camera.enclosureName}
            </span>
            <span className="text-white/25">|</span>
            <span className="mono-nums text-[11px] text-emerald-300">{camera.cameraCode}</span>
            <span className="text-white/25">·</span>
            <span className="text-[11px] text-white/80">{camera.species}</span>
            <span className="hidden items-center gap-1 text-[11px] text-white/60 sm:inline-flex">
              <MapPin className="h-3 w-3 text-drone" />
              <span className="mono-nums">{formatCoords(camera.location?.coordinates)}</span>
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="hidden rounded-xl border border-white/15 bg-[#0B100E]/75 px-3 py-2 text-right backdrop-blur-md md:block">
              <p className="mono-nums text-xs font-medium text-white">
                {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </p>
              {camera.type === 'drone' && camera.droneTelemetry ? (
                <p className="mono-nums flex items-center gap-1.5 text-[10px] text-drone">
                  <BatteryCharging className="h-3 w-3 text-healthy" />
                  {camera.droneTelemetry.battery}% · ALT {camera.droneTelemetry.altitudeM}m
                </p>
              ) : (
                <p className="mono-nums text-[10px] text-white/60">{camera.zone}</p>
              )}
            </div>

            <button
              type="button"
              onClick={closeFullscreen}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#0B100E]/80 text-white transition hover:border-white/40 hover:bg-white/10"
              aria-label="Exit Fullscreen"
              title="Exit Fullscreen (Esc)"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Left / Right navigation arrows */}
        {cameras.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#0B100E]/70 text-white backdrop-blur-md transition hover:bg-white/15"
              title="Previous Camera (←)"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#0B100E]/70 text-white backdrop-blur-md transition hover:bg-white/15"
              title="Next Camera (→)"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Pinned Control Dock Directly Below the Video */}
      <div className="border-t border-line bg-surface px-4 py-3 lg:px-6">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4">
          {/* 1. Feeding Check Control */}
          <div className="min-w-[240px] flex-1 lg:flex-none lg:min-w-[280px]">
            <FeedingToggleBar camera={camera} expanded />
          </div>

          {/* 2. Thermal Controls + Palette + Motion + Day/Night */}
          <div className="flex flex-wrap items-center gap-2">
            <ThermalControls
              enabled={thermal.enabled}
              palette={thermal.palette}
              showMotion={thermal.showMotion}
              lightingMode={camera.lightingMode}
              onToggleThermal={() =>
                setThermalForCamera(camera._id, { enabled: !thermal.enabled })
              }
              onChangePalette={(p) => setThermalForCamera(camera._id, { palette: p })}
              onToggleMotion={() =>
                setThermalForCamera(camera._id, { showMotion: !thermal.showMotion })
              }
              onToggleLighting={() => toggleCameraLighting(camera._id)}
            />
          </div>

          {/* 3. Demo Anomaly + Snapshot + Send Aid */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleAnomalous(camera._id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isAnomalous
                  ? 'border-aid/50 bg-aid/15 text-aid'
                  : 'border-line bg-elevated text-muted hover:text-ink'
              }`}
              title="Simulate sluggish/abnormal behavior to test Thermal + Send Aid"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{isAnomalous ? 'Clear Anomaly' : 'Simulate Anomaly'}</span>
            </button>

            <button
              type="button"
              onClick={handleSnapshot}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink transition hover:border-drone/50"
            >
              <Camera className="h-3.5 w-3.5 text-drone" />
              <span>Snapshot</span>
            </button>

            <button
              type="button"
              onClick={() => openSendAid(camera._id)}
              className="inline-flex items-center gap-2 rounded-lg border border-aid/70 bg-aid px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-red-600"
            >
              <Siren className="h-4 w-4" />
              <span>Send Aid</span>
            </button>
          </div>
        </div>
        <p className="mono-nums mx-auto mt-2 hidden max-w-[1680px] text-[10px] text-muted sm:block">
          Shortcuts: ESC exit · ← / → switch camera ({currentIdx + 1}/{cameras.length}) · T toggle thermal mode
        </p>
      </div>
    </div>
  );
}

import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { BatteryCharging, Moon, Navigation, Sun, Video } from 'lucide-react';
import { createWildlifeSimulation } from '../../utils/simulatedWildlife.js';
import { createThermalProcessor } from '../../utils/thermalShader.js';
import { getLocalVideoEntry } from '../../utils/videoStore.js';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';

const VideoFeedCanvas = forwardRef(function VideoFeedCanvas(
  {
    camera,
    thermalEnabled = false,
    palette = 'ironbow',
    showMotion = true,
    lightingOverride = null,
    anomalous = false,
    compact = false,
    highRes = false,
    registerForSnapshot = true,
    showHud = true,
    onClick,
  },
  ref
) {
  const { registerCaptureHandler } = useCameraFocus();
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const simRef = useRef(null);
  const thermalRef = useRef(null);
  const stateRef = useRef({ thermalEnabled, palette, showMotion, lightingOverride, anomalous, camera });
  const [localVideoVersion, setLocalVideoVersion] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [droneHeading, setDroneHeading] = useState(camera?.droneTelemetry?.headingDeg || 110);

  const effectiveLighting = lightingOverride || camera?.lightingMode || 'day';
  const isDrone = camera?.type === 'drone';

  // Resolve local video source (in-memory uploaded file objectURL takes precedence over static path)
  const localEntry = camera?._id ? getLocalVideoEntry(camera._id) : null;
  const videoSrc =
    camera?.feedMode === 'local_video'
      ? localEntry?.objectUrl || camera?.videoUrl || null
      : localEntry?.objectUrl || null;

  useEffect(() => {
    const onChange = (e) => {
      if (!e.detail?.cameraId || e.detail.cameraId === camera?._id) {
        setLocalVideoVersion((v) => v + 1);
      }
    };
    window.addEventListener('wildwatch:localVideoChanged', onChange);
    return () => window.removeEventListener('wildwatch:localVideoChanged', onChange);
  }, [camera?._id]);

  // Keep latest props in ref for smooth 30fps RAF loop without restarting canvas
  useEffect(() => {
    stateRef.current = {
      thermalEnabled,
      palette,
      showMotion,
      lightingMode: effectiveLighting,
      anomalous,
      camera,
      useLocalVideo: Boolean(videoSrc && videoReady && !videoError),
    };
  }, [thermalEnabled, palette, showMotion, effectiveLighting, anomalous, camera, videoSrc, videoReady, videoError]);

  // Reset error when src changes
  useEffect(() => {
    setVideoReady(false);
    setVideoError(false);
  }, [videoSrc, localVideoVersion]);

  const width = highRes ? 640 : 480;
  const height = highRes ? 360 : 270;

  const captureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    try {
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return null;
    }
  };

  useImperativeHandle(ref, () => ({ captureSnapshot }));

  useEffect(() => {
    if (!registerForSnapshot || !camera?._id) return undefined;
    return registerCaptureHandler(camera._id, captureSnapshot);
  }, [registerForSnapshot, camera?._id, registerCaptureHandler]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !camera) return undefined;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    simRef.current = createWildlifeSimulation({
      cameraCode: camera.cameraCode,
      preset: camera.scenePreset || 'tiger',
      animalCount: camera.animalCount || 2,
      isDrone,
      width,
      height,
    });
    thermalRef.current = createThermalProcessor(width, height);

    let rafId = null;
    let lastTime = performance.now();
    let accumulator = 0;
    const frameInterval = 1000 / 30; // Smooth 30fps
    let headingTick = 0;

    function tick(now) {
      rafId = requestAnimationFrame(tick);
      const elapsed = now - lastTime;
      lastTime = now;
      accumulator += elapsed;
      if (accumulator < frameInterval) return;
      const dtSec = Math.min(0.08, accumulator / 1000);
      accumulator = 0;

      const s = stateRef.current;
      const timeSec = now / 1000;

      if (s.useLocalVideo && videoRef.current && videoRef.current.readyState >= 2) {
        const videoEl = videoRef.current;
        if (s.thermalEnabled) {
          thermalRef.current.render({
            source: videoEl,
            outputCtx: ctx,
            palette: s.palette,
            showMotion: s.showMotion,
            isLocalVideo: true,
            timestamp: now,
            compactScaleBar: compact,
          });
        } else {
          ctx.drawImage(videoEl, 0, 0, width, height);
          if (s.lightingMode === 'night') {
            ctx.fillStyle = 'rgba(4, 7, 12, 0.58)';
            ctx.fillRect(0, 0, width, height);
          }
        }
        return;
      }

      const simResult = simRef.current.step({
        timeSec,
        dtSec,
        lightingMode: s.lightingMode,
        anomalous: s.anomalous,
      });

      if (s.thermalEnabled) {
        thermalRef.current.render({
          source: simResult.heatCanvas,
          outputCtx: ctx,
          palette: s.palette,
          showMotion: s.showMotion,
          isLocalVideo: false,
          heatEntities: simResult.entities,
          timestamp: now,
          compactScaleBar: compact,
        });
      } else {
        ctx.drawImage(simResult.visualCanvas, 0, 0, width, height);
      }

      if (simResult.droneOffset) {
        headingTick += 1;
        if (headingTick % 12 === 0) {
          setDroneHeading(simResult.droneOffset.headingDeg);
        }
      }
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [camera?._id, camera?.cameraCode, camera?.scenePreset, camera?.animalCount, isDrone, width, height, compact]);

  // Reset thermal motion trails when palette/toggle switches
  useEffect(() => {
    thermalRef.current?.reset();
  }, [thermalEnabled, palette]);

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden bg-[#070B09] select-none ${
        onClick ? 'cursor-pointer' : ''
      } aspect-video w-full`}
    >
      {/* Hidden local video element piped through canvas thermal shader */}
      {videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          autoPlay
          loop
          muted
          playsInline
          crossOrigin="anonymous"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoError(true)}
          className="hidden"
        />
      )}

      <canvas
        ref={canvasRef}
        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
      />

      {/* Subtle viewfinder corner brackets */}
      {showHud && (
        <>
          <span className="hud-corner left-2 top-2 rounded-tl-[2px] border-l border-t" />
          <span className="hud-corner right-2 top-2 rounded-tr-[2px] border-r border-t" />
          <span className="hud-corner bottom-2 left-2 rounded-bl-[2px] border-b border-l" />
          <span className="hud-corner bottom-2 right-2 rounded-br-[2px] border-b border-r" />
        </>
      )}

      {/* Top-left LIVE / REC pill + Camera ID */}
      {showHud && camera && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0B100E]/75 px-2 py-0.5 backdrop-blur-sm">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                camera.status === 'online' ? 'bg-aid ops-pulse' : 'bg-amberops'
              }`}
            />
            <span className="mono-nums text-[10px] font-semibold tracking-wider text-[#EEF2EF]">
              {camera.status === 'online' ? 'LIVE' : camera.status.toUpperCase()}
            </span>
            <span className="text-white/25">|</span>
            <span className="mono-nums text-[10px] font-medium text-[#EEF2EF]">
              {camera.cameraCode}
            </span>
          </div>

          {thermalEnabled && (
            <span className="mono-nums rounded-md border border-amberops/45 bg-amberops/20 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-amberops backdrop-blur-sm">
              IR · {palette}
            </span>
          )}

          {videoSrc && videoReady && !videoError && (
            <span className="inline-flex items-center gap-1 rounded-md border border-drone/40 bg-drone/20 px-1.5 py-0.5 text-[9.5px] font-medium text-drone backdrop-blur-sm">
              <Video className="h-2.5 w-2.5" /> LOCAL
            </span>
          )}

          {anomalous && (
            <span className="mono-nums ops-pulse rounded-md border border-aid/60 bg-aid/30 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-red-100 backdrop-blur-sm">
              ANOMALY
            </span>
          )}
        </div>
      )}

      {/* Top-right species & lighting badge */}
      {showHud && camera && !compact && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-md border border-white/15 bg-[#0B100E]/70 px-2 py-0.5 text-[10px] text-[#EEF2EF] backdrop-blur-sm">
            {effectiveLighting === 'night' ? (
              <Moon className="h-2.5 w-2.5 text-drone" />
            ) : (
              <Sun className="h-2.5 w-2.5 text-amberops" />
            )}
            <span className="max-w-[130px] truncate font-medium">{camera.species}</span>
          </div>
        </div>
      )}

      {/* Drone bottom telemetry overlay */}
      {showHud && isDrone && camera?.droneTelemetry && !compact && (
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-20 flex items-center justify-between">
          <div className="flex items-center gap-2 rounded-md border border-drone/30 bg-[#0B100E]/75 px-2 py-0.5 text-[10px] text-[#EEF2EF] backdrop-blur-sm">
            <span className="mono-nums inline-flex items-center gap-1 text-drone">
              <Navigation className="h-2.5 w-2.5" />
              HDG {String(droneHeading).padStart(3, '0')}°
            </span>
            <span className="text-white/25">·</span>
            <span className="mono-nums">ALT {camera.droneTelemetry.altitudeM}m</span>
            <span className="text-white/25">·</span>
            <span className="mono-nums">{camera.droneTelemetry.speedKmh} km/h</span>
          </div>
          <div className="mono-nums inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#0B100E]/75 px-2 py-0.5 text-[10px] text-healthy backdrop-blur-sm">
            <BatteryCharging className="h-3 w-3" />
            {camera.droneTelemetry.battery}%
          </div>
        </div>
      )}

      {/* Subtle hover enlarge hint */}
      {onClick && !compact && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/15 group-hover:opacity-100">
          <span className="mono-nums rounded-lg border border-white/25 bg-[#0B100E]/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-white backdrop-blur-sm">
            Click to Enlarge
          </span>
        </div>
      )}
    </div>
  );
});

export default VideoFeedCanvas;

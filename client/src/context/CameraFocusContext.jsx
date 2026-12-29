import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/axios.js';
import { useAuth } from './AuthContext.jsx';
import { useSocket } from './SocketContext.jsx';

const CameraFocusContext = createContext(null);

export function CameraFocusProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { subscribe, connected } = useSocket();

  const [cameras, setCameras] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  const [activeCameraId, setActiveCameraId] = useState(null);
  const [fullscreenCameraId, setFullscreenCameraId] = useState(null);

  // Per-camera live Thermal UI state synced between cards, fullscreen, and Send Aid snapshot
  const [thermalSettings, setThermalSettings] = useState({});
  // Per-camera local night/day preview override (optional instant toggle without DB delay)
  const [anomalousMap, setAnomalousMap] = useState({});

  // Send Aid drawer state
  const [aidModalState, setAidModalState] = useState({
    open: false,
    cameraId: null,
    snapshotDataUrl: null,
    isThermalCapture: false,
  });

  // Snapshot capture callback registry keyed by cameraId
  const captureHandlersRef = useRef(new Map());

  const registerCaptureHandler = useCallback((cameraId, fn) => {
    if (!cameraId) return () => {};
    captureHandlersRef.current.set(cameraId, fn);
    return () => {
      if (captureHandlersRef.current.get(cameraId) === fn) {
        captureHandlersRef.current.delete(cameraId);
      }
    };
  }, []);

  const captureCameraSnapshot = useCallback((cameraId) => {
    const fn = captureHandlersRef.current.get(cameraId);
    if (typeof fn === 'function') {
      try {
        return fn();
      } catch {
        return null;
      }
    }
    return null;
  }, []);

  const getThermalSetting = useCallback(
    (cameraId) =>
      thermalSettings[cameraId] || {
        enabled: false,
        palette: 'ironbow',
        showMotion: true,
      },
    [thermalSettings]
  );

  const setThermalForCamera = useCallback((cameraId, patch) => {
    setThermalSettings((prev) => {
      const current = prev[cameraId] || {
        enabled: false,
        palette: 'ironbow',
        showMotion: true,
      };
      return {
        ...prev,
        [cameraId]: { ...current, ...patch },
      };
    });
  }, []);

  const toggleAnomalous = useCallback((cameraId) => {
    setAnomalousMap((prev) => ({ ...prev, [cameraId]: !prev[cameraId] }));
  }, []);

  const fetchAll = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingData(true);
    try {
      const [camRes, alertRes, teamRes] = await Promise.all([
        api.get('/cameras'),
        api.get('/alerts'),
        api.get('/teams'),
      ]);
      const fetchedCameras = camRes.data.cameras || [];
      setCameras(fetchedCameras);
      setAlerts(alertRes.data.alerts || []);
      setTeams(teamRes.data.teams || []);
      setActiveCameraId((prev) => {
        if (prev && fetchedCameras.some((c) => c._id === prev)) return prev;
        return fetchedCameras[0]?._id || null;
      });
    } catch {
      // Errors handled via axios / view notices
    } finally {
      setLoadingData(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAll();
    } else {
      setCameras([]);
      setAlerts([]);
      setTeams([]);
      setActiveCameraId(null);
      setFullscreenCameraId(null);
    }
  }, [isAuthenticated, fetchAll]);

  // Real-time Socket.io synchronization
  useEffect(() => {
    if (!connected) return undefined;

    const unsubs = [
      subscribe('feeding:updated', (payload) => {
        setCameras((prev) =>
          prev.map((cam) =>
            cam._id === payload.cameraId ? { ...cam, todayFeeding: payload } : cam
          )
        );
      }),
      subscribe('camera:updated', (payload) => {
        if (payload.action === 'deleted') {
          setCameras((prev) => prev.filter((c) => c._id !== payload.cameraId));
          return;
        }
        if (payload.camera) {
          setCameras((prev) => {
            const exists = prev.some((c) => c._id === payload.camera._id);
            if (!exists) return [...prev, payload.camera];
            return prev.map((c) =>
              c._id === payload.camera._id
                ? { ...c, ...payload.camera, todayFeeding: payload.camera.todayFeeding || c.todayFeeding }
                : c
            );
          });
        } else if (payload.cameraId && payload.lightingMode) {
          setCameras((prev) =>
            prev.map((c) =>
              c._id === payload.cameraId ? { ...c, lightingMode: payload.lightingMode } : c
            )
          );
        }
      }),
      subscribe('alert:created', (payload) => {
        if (!payload?.alert) return;
        setAlerts((prev) => {
          const filtered = prev.filter((a) => a._id !== payload.alert._id);
          return [payload.alert, ...filtered];
        });
      }),
      subscribe('alert:updated', (payload) => {
        if (!payload?.alert) return;
        setAlerts((prev) => {
          const exists = prev.some((a) => a._id === payload.alert._id);
          if (!exists) return [payload.alert, ...prev];
          return prev.map((a) => (a._id === payload.alert._id ? payload.alert : a));
        });
      }),
      subscribe('team:locationUpdated', (payload) => {
        if (!payload?.teamId) return;
        setTeams((prev) =>
          prev.map((t) =>
            t._id === payload.teamId
              ? {
                  ...t,
                  location: payload.location,
                  lastLocationUpdate: payload.lastLocationUpdate,
                }
              : t
          )
        );
      }),
      subscribe('team:availabilityUpdated', (payload) => {
        if (!payload?.team) return;
        setTeams((prev) => {
          const exists = prev.some((t) => t._id === payload.team._id);
          if (!exists) return [...prev, payload.team];
          return prev.map((t) => (t._id === payload.team._id ? { ...t, ...payload.team } : t));
        });
      }),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [connected, subscribe]);

  const openFullscreen = useCallback((cameraId) => {
    setActiveCameraId(cameraId);
    setFullscreenCameraId(cameraId);
  }, []);

  const closeFullscreen = useCallback(() => {
    setFullscreenCameraId(null);
  }, []);

  const openSendAid = useCallback(
    (explicitCameraId = null) => {
      const targetId =
        explicitCameraId || fullscreenCameraId || activeCameraId || cameras[0]?._id || null;
      if (targetId) {
        setActiveCameraId(targetId);
      }
      const thermalOn = Boolean(targetId && getThermalSetting(targetId).enabled);
      const snapshotDataUrl = targetId ? captureCameraSnapshot(targetId) : null;

      setAidModalState({
        open: true,
        cameraId: targetId,
        snapshotDataUrl,
        isThermalCapture: thermalOn,
      });
    },
    [fullscreenCameraId, activeCameraId, cameras, getThermalSetting, captureCameraSnapshot]
  );

  const closeSendAid = useCallback(() => {
    setAidModalState({
      open: false,
      cameraId: null,
      snapshotDataUrl: null,
      isThermalCapture: false,
    });
  }, []);

  const toggleCameraLighting = useCallback(async (cameraId, nextMode) => {
    try {
      const { data } = await api.patch(`/cameras/${cameraId}/lighting`, {
        lightingMode: nextMode,
      });
      setCameras((prev) =>
        prev.map((c) => (c._id === cameraId ? { ...c, lightingMode: data.camera.lightingMode } : c))
      );
      return data.camera;
    } catch (err) {
      throw err;
    }
  }, []);

  const updateFeedingStatus = useCallback(async (cameraId, payload) => {
    const { data } = await api.put(`/feeding/${cameraId}`, payload);
    setCameras((prev) =>
      prev.map((c) => (c._id === cameraId ? { ...c, todayFeeding: data.feeding } : c))
    );
    return data.feeding;
  }, []);

  const activeAlerts = alerts.filter((a) => a.status !== 'resolved');

  return (
    <CameraFocusContext.Provider
      value={{
        cameras,
        setCameras,
        alerts,
        setAlerts,
        activeAlerts,
        teams,
        setTeams,
        loadingData,
        refreshAll: fetchAll,
        activeCameraId,
        setActiveCameraId,
        fullscreenCameraId,
        openFullscreen,
        closeFullscreen,
        getThermalSetting,
        setThermalForCamera,
        anomalousMap,
        toggleAnomalous,
        registerCaptureHandler,
        captureCameraSnapshot,
        aidModalState,
        openSendAid,
        closeSendAid,
        toggleCameraLighting,
        updateFeedingStatus,
      }}
    >
      {children}
    </CameraFocusContext.Provider>
  );
}

export function useCameraFocus() {
  const ctx = useContext(CameraFocusContext);
  if (!ctx) throw new Error('useCameraFocus must be used inside CameraFocusProvider');
  return ctx;
}

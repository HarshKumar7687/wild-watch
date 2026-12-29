import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  Radio,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react';
import api from '../../api/axios.js';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { AVAILABILITY_META, formatCoords, formatDistance } from '../../utils/formatters.js';

const REASON_CHIPS = [
  'Abnormal movement',
  'Suspected illness / lethargy',
  'Injury / limping',
  'Refusing food',
  'Aggression / distress',
  'Other',
];

const SEVERITIES = [
  { id: 'normal', label: 'Normal', cls: 'border-drone/40 bg-drone/10 text-drone' },
  { id: 'urgent', label: 'Urgent', cls: 'border-amberops/45 bg-amberops/10 text-amberops' },
  { id: 'critical', label: 'Critical', cls: 'border-aid/50 bg-aid/15 text-aid' },
];

export default function SendAidModal() {
  const {
    cameras,
    teams,
    aidModalState,
    closeSendAid,
    captureCameraSnapshot,
    getThermalSetting,
    setActiveCameraId,
  } = useCameraFocus();
  const { pushToast } = useSocket();

  const [selectedCameraId, setSelectedCameraId] = useState(null);
  const [reason, setReason] = useState('Abnormal movement');
  const [severity, setSeverity] = useState('urgent');
  const [message, setMessage] = useState('');
  const [snapshotUrl, setSnapshotUrl] = useState(null);
  const [isThermalCapture, setIsThermalCapture] = useState(false);

  const [nearestLoading, setNearestLoading] = useState(false);
  const [nearestData, setNearestData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedCamera = useMemo(
    () => cameras.find((c) => c._id === selectedCameraId) || null,
    [cameras, selectedCameraId]
  );

  // Initialize drawer state when opened
  useEffect(() => {
    if (!aidModalState.open) return;
    const camId = aidModalState.cameraId || cameras[0]?._id || null;
    setSelectedCameraId(camId);
    setReason('Abnormal movement');
    setSeverity('urgent');
    setError('');
    setSnapshotUrl(aidModalState.snapshotDataUrl || null);
    setIsThermalCapture(Boolean(aidModalState.isThermalCapture));
  }, [aidModalState.open, aidModalState.cameraId, aidModalState.snapshotDataUrl, aidModalState.isThermalCapture, cameras]);

  // Pre-fill default message whenever selected enclosure changes
  useEffect(() => {
    if (!aidModalState.open || !selectedCamera) return;
    setMessage(
      `Animal is not behaving normally in ${selectedCamera.enclosureName}. Immediate examination requested.`
    );
  }, [aidModalState.open, selectedCamera?._id, selectedCamera?.enclosureName]);

  // Fetch live nearest aid team whenever selected enclosure or team roster/positions change
  useEffect(() => {
    if (!aidModalState.open || !selectedCamera?.location?.coordinates) return undefined;
    const [lng, lat] = selectedCamera.location.coordinates;
    let cancelled = false;
    setNearestLoading(true);
    api
      .get('/teams/nearest', { params: { lng, lat } })
      .then(({ data }) => {
        if (!cancelled) setNearestData(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to compute nearest aid team.');
        }
      })
      .finally(() => {
        if (!cancelled) setNearestLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [aidModalState.open, selectedCamera?.location?.coordinates?.[0], selectedCamera?.location?.coordinates?.[1], teams]);

  if (!aidModalState.open) return null;

  const handleCameraSwitch = (newCamId) => {
    setSelectedCameraId(newCamId);
    setActiveCameraId(newCamId);
    const snap = captureCameraSnapshot(newCamId);
    const th = getThermalSetting(newCamId);
    setSnapshotUrl(snap);
    setIsThermalCapture(Boolean(th.enabled));
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!selectedCamera || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/alerts', {
        cameraId: selectedCamera._id,
        reason,
        severity,
        message,
        snapshotDataUrl: snapshotUrl,
        isThermalCapture,
      });

      const alert = data.alert;
      pushToast({
        type: alert.assignedTeamId ? 'success' : 'alert',
        title: `Dispatched · ${alert.alertCode}`,
        message: alert.assignedTeamId
          ? `${alert.assignedTeamId.name} assigned (${formatDistance(alert.distanceMeters)}, ETA ~${alert.etaMinutes} min).`
          : 'Alert created with no available team online — ready for escalation.',
        actionPath: '/alerts',
        actionLabel: 'Track Alert',
      });
      closeSendAid();
    } catch (err) {
      setError(err.response?.data?.message || 'Dispatch failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const nearest = nearestData?.nearest || null;

  return (
    <div className="fixed inset-0 z-[1150] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={closeSendAid}
      />

      {/* Slide-over Dispatch Drawer */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-float">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-aid/40 bg-aid/15 text-aid">
              <Siren className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">Emergency Aid Dispatch</h2>
              <p className="text-xs text-muted">Auto-routes the closest available GPS team</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSendAid}
            className="rounded-lg border border-line bg-elevated p-1.5 text-muted hover:text-ink"
            aria-label="Close Send Aid drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleDispatch} className="flex flex-1 flex-col overflow-y-auto px-5 py-4">
          <div className="space-y-5">
            {/* Auto-selected Enclosure */}
            <div className="rounded-xl border border-line bg-elevated/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Locked Enclosure / Area
                </label>
                {selectedCamera && (
                  <span className="mono-nums inline-flex items-center gap-1 rounded-md border border-healthy/30 bg-healthy/10 px-2 py-0.5 text-[10px] font-medium text-healthy">
                    <CheckCircle2 className="h-3 w-3" /> Auto-Selected
                  </span>
                )}
              </div>

              <select
                value={selectedCameraId || ''}
                onChange={(e) => handleCameraSwitch(e.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-aid/60 focus:outline-none"
              >
                {cameras.map((cam) => (
                  <option key={cam._id} value={cam._id}>
                    {cam.cameraCode} — {cam.enclosureName} ({cam.species})
                  </option>
                ))}
              </select>

              {selectedCamera && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-drone" />
                    <span className="mono-nums">{formatCoords(selectedCamera.location?.coordinates)}</span>
                  </span>
                  <span className="mono-nums uppercase">{selectedCamera.zone}</span>
                </div>
              )}

              {/* Live captured snapshot preview */}
              {snapshotUrl && (
                <div className="relative mt-3 overflow-hidden rounded-lg border border-line bg-[#070B09]">
                  <img
                    src={snapshotUrl}
                    alt={`${selectedCamera?.enclosureName || 'Camera'} live snapshot`}
                    className="h-36 w-full object-cover"
                  />
                  <span className="mono-nums absolute left-2 top-2 rounded border border-white/15 bg-[#0B100E]/80 px-2 py-0.5 text-[9.5px] font-semibold uppercase text-white">
                    Auto-Captured {isThermalCapture ? '· Thermal IR' : '· Visual'}
                  </span>
                </div>
              )}
            </div>

            {/* Live Nearest Aid Team Preview */}
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <div className="flex items-center justify-between">
                <span className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Nearest Available Aid Team
                </span>
                <span className="mono-nums inline-flex items-center gap-1 text-[10px] text-drone">
                  <Radio className="h-3 w-3" /> Live GPS
                </span>
              </div>

              {nearestLoading ? (
                <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-drone" />
                  Calculating Haversine distance &amp; ETA...
                </div>
              ) : nearest ? (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex items-center justify-between rounded-lg border border-healthy/35 bg-healthy/10 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{nearest.name}</p>
                      <p className="mono-nums mt-0.5 text-[10.5px] text-muted">
                        {nearest.teamCode} · {nearest.sector}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="mono-nums text-sm font-semibold text-healthy">
                        {formatDistance(nearest.distanceMeters)}
                      </p>
                      <p className="mono-nums inline-flex items-center gap-1 text-[10.5px] text-ink/80">
                        <Navigation className="h-2.5 w-2.5 text-drone" />
                        ETA ~{nearest.etaMinutes} min
                      </p>
                    </div>
                  </div>

                  {nearestData?.backupTeams?.length > 0 && (
                    <div className="space-y-1">
                      <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
                        Backup Units Ready
                      </p>
                      {nearestData.backupTeams.map((team) => (
                        <div
                          key={team._id}
                          className="flex items-center justify-between rounded-lg border border-line bg-elevated/50 px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-ink/90">{team.name}</span>
                          <span className="mono-nums text-[10.5px] text-muted">
                            {formatDistance(team.distanceMeters)} · ~{team.etaMinutes}m
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-2.5 rounded-lg border border-aid/40 bg-aid/10 p-3 text-xs text-aid">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="h-4 w-4" />
                    No Aid Teams currently marked Available
                  </p>
                  <p className="mt-1 text-[11px] text-ink/80">
                    Dispatching will still create an escalated alert so responders or admin can
                    immediately accept or reassign once a unit frees up.
                  </p>
                </div>
              )}

              {nearestData?.unavailableTeams?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {nearestData.unavailableTeams.map((t) => {
                    const meta = AVAILABILITY_META[t.availability] || AVAILABILITY_META.offline;
                    return (
                      <span
                        key={t._id}
                        className="mono-nums inline-flex items-center gap-1 rounded-md border border-line bg-elevated px-2 py-0.5 text-[10px] text-muted"
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {t.teamCode || t.name} ({meta.label})
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Reason Chips */}
            <div>
              <label className="mono-nums mb-2 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Incident Reason
              </label>
              <div className="flex flex-wrap gap-1.5">
                {REASON_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setReason(chip)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      reason === chip
                        ? 'border-aid/60 bg-aid/15 text-aid'
                        : 'border-line bg-elevated text-muted hover:text-ink'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Severity */}
            <div>
              <label className="mono-nums mb-2 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Priority Severity
              </label>
              <div className="grid grid-cols-3 gap-2">
                {SEVERITIES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSeverity(s.id)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      severity === s.id
                        ? s.cls
                        : 'border-line bg-elevated text-muted hover:text-ink'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Message */}
            <div>
              <label className="mono-nums mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Dispatch Note
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                className="w-full resize-none rounded-lg border border-line bg-elevated/60 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-aid/60 focus:outline-none"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-aid/40 bg-aid/10 px-3 py-2 text-xs text-aid">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Sticky Submit Footer */}
          <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={closeSendAid}
              className="rounded-lg border border-line bg-elevated px-4 py-2.5 text-xs font-medium text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedCamera}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-aid/70 bg-aid px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-600 disabled:opacity-60"
            >
              <Siren className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Dispatching...'
                  : nearest
                    ? `Dispatch ${nearest.teamCode || nearest.name}`
                    : 'Raise Escalated Alert'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  ShieldAlert,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import {
  ALERT_STATUS_META,
  SEVERITY_META,
  formatCoords,
  formatDistance,
  timeAgo,
} from '../../utils/formatters.js';
import AlertTimeline from './AlertTimeline.jsx';

const EXAM_OUTCOMES = [
  'Healthy',
  'Under Observation',
  'Needs Vet Treatment',
  'Critical',
];

export default function AlertCard({ alert, onUpdated }) {
  const { user, isAdmin } = useAuth();
  const { openFullscreen, teams } = useCameraFocus();
  const { pushToast } = useSocket();

  const [expanded, setExpanded] = useState(alert.status !== 'resolved');
  const [busy, setBusy] = useState(false);
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [examOutcome, setExamOutcome] = useState('Healthy');
  const [examNotes, setExamNotes] = useState('');
  const [medicationAction, setMedicationAction] = useState('');
  const [reassignId, setReassignId] = useState('');

  const statusMeta = ALERT_STATUS_META[alert.status] || ALERT_STATUS_META.dispatched;
  const sevMeta = SEVERITY_META[alert.severity] || SEVERITY_META.urgent;

  const assignedId = alert.assignedTeamId?._id || alert.assignedTeamId;
  const isAssignedToMe = assignedId && user?._id && assignedId === user._id;
  const canAct = isAdmin || isAssignedToMe;

  const updateStatus = async (status, extra = {}) => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/alerts/${alert._id}/status`, {
        status,
        ...extra,
      });
      onUpdated?.(data.alert);
      setShowResolveForm(false);
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Update failed',
        message: err.response?.data?.message || 'Could not update alert status.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleEscalate = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/alerts/${alert._id}/escalate`);
      onUpdated?.(data.alert);
      if (data.escalated === false) {
        pushToast({
          type: 'alert',
          title: 'Escalation Notice',
          message: data.message || 'No other available team online.',
        });
      }
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Escalation failed',
        message: err.response?.data?.message || 'Unable to escalate alert.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReassign = async () => {
    if (!reassignId) return;
    setBusy(true);
    try {
      const { data } = await api.patch(`/alerts/${alert._id}/status`, {
        reassignTeamId: reassignId,
      });
      onUpdated?.(data.alert);
      setReassignId('');
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Reassign failed',
        message: err.response?.data?.message || 'Unable to reassign team.',
      });
    } finally {
      setBusy(false);
    }
  };

  const camId = alert.cameraId?._id || alert.cameraId;

  return (
    <article
      className={`overflow-hidden rounded-xl border bg-surface shadow-panel transition ${
        alert.status === 'resolved'
          ? 'border-line opacity-90'
          : alert.severity === 'critical'
            ? 'border-aid/60'
            : 'border-amberops/40'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-nums text-xs font-semibold text-ink">{alert.alertCode}</span>
            <span className={`mono-nums rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${sevMeta.color}`}>
              {sevMeta.label}
            </span>
            <span className={`mono-nums rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusMeta.color}`}>
              {statusMeta.label}
            </span>
            <span className="mono-nums text-[10.5px] text-muted">{timeAgo(alert.createdAt)}</span>
          </div>

          <h3 className="mt-1.5 text-sm font-semibold text-ink">
            {alert.enclosureName}
            <span className="font-normal text-muted"> · {alert.reason}</span>
          </h3>
          <p className="mt-0.5 text-xs text-muted">{alert.message}</p>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-drone" />
              <span className="mono-nums">{formatCoords(alert.location?.coordinates)}</span>
            </span>
            {alert.assignedTeamId && (
              <span className="inline-flex items-center gap-1 text-ink/90">
                <UserCheck className="h-3 w-3 text-healthy" />
                {alert.assignedTeamId.name || 'Assigned Unit'}
              </span>
            )}
            {alert.distanceMeters !== null && alert.distanceMeters !== undefined && (
              <span className="mono-nums inline-flex items-center gap-1">
                <Navigation className="h-3 w-3 text-drone" />
                {formatDistance(alert.distanceMeters)} · ETA ~{alert.etaMinutes}m
              </span>
            )}
          </div>
        </div>

        {/* Right thumbnail + inspect button */}
        <div className="flex items-start gap-2.5">
          {alert.snapshotDataUrl && (
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-line bg-[#070B09]">
              <img
                src={alert.snapshotDataUrl}
                alt="Alert capture"
                className="h-full w-full object-cover"
              />
              {alert.isThermalCapture && (
                <span className="mono-nums absolute bottom-1 left-1 rounded bg-black/75 px-1 py-0.5 text-[8.5px] text-amberops">
                  IR
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {camId && (
              <button
                type="button"
                onClick={() => openFullscreen(camId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-drone/50"
              >
                <Camera className="h-3.5 w-3.5 text-drone" />
                <span>Inspect Feed</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] text-muted hover:text-ink"
            >
              {expanded ? (
                <>
                  Hide <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  Details <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      {alert.status !== 'resolved' && canAct && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated/40 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {(alert.status === 'dispatched' || alert.status === 'escalated') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => updateStatus('en_route')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-drone/45 bg-drone/15 px-3 py-1.5 text-xs font-semibold text-drone transition hover:bg-drone/25 disabled:opacity-60"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                Acknowledge / En Route
              </button>
            )}
            {alert.status === 'en_route' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => updateStatus('examining')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amberops/45 bg-amberops/15 px-3 py-1.5 text-xs font-semibold text-amberops transition hover:bg-amberops/25 disabled:opacity-60"
              >
                <Stethoscope className="h-3.5 w-3.5" />
                On Site / Examining
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowResolveForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-healthy/45 bg-healthy/15 px-3 py-1.5 text-xs font-semibold text-healthy transition hover:bg-healthy/25 disabled:opacity-60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Resolved
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleEscalate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-aid/40 bg-aid/10 px-3 py-1.5 text-xs font-medium text-aid transition hover:bg-aid hover:text-white disabled:opacity-60"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Escalate to Next Nearest
            </button>
          </div>

          {isAdmin && teams.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={reassignId}
                onChange={(e) => setReassignId(e.target.value)}
                className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] text-ink focus:outline-none"
              >
                <option value="">Reassign team...</option>
                {teams.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.teamCode || t.name} ({t.availability})
                  </option>
                ))}
              </select>
              {reassignId && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReassign}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-healthy/50"
                >
                  Assign
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Examination Resolution Form */}
      {showResolveForm && alert.status !== 'resolved' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateStatus('resolved', { examOutcome, examNotes, medicationAction });
          }}
          className="space-y-3 border-t border-line bg-elevated/60 px-4 py-3.5"
        >
          <p className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-healthy">
            Examination Outcome Report
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-muted">Health Assessment</label>
              <select
                value={examOutcome}
                onChange={(e) => setExamOutcome(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-xs text-ink focus:border-healthy/60 focus:outline-none"
              >
                {EXAM_OUTCOMES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-muted">Medication / Action Taken</label>
              <input
                type="text"
                value={medicationAction}
                onChange={(e) => setMedicationAction(e.target.value)}
                placeholder="e.g., Antiseptic spray, electrolytes"
                className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-muted">Findings / Exam Notes</label>
            <textarea
              rows={2}
              required
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
              placeholder="Summarize physical condition, gait, appetite, and follow-up plan..."
              className="w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowResolveForm(false)}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-healthy px-3.5 py-1.5 text-xs font-semibold text-[#0B100E] hover:bg-emerald-400"
            >
              {busy ? 'Closing...' : 'Submit & Resolve'}
            </button>
          </div>
        </form>
      )}

      {/* Expanded Timeline & Resolution Summary */}
      {expanded && (
        <div className="border-t border-line px-4 py-3.5">
          {alert.status === 'resolved' && (alert.examOutcome || alert.examNotes) && (
            <div className="mb-4 rounded-lg border border-healthy/30 bg-healthy/10 p-3 text-xs">
              <p className="font-semibold text-healthy">
                Outcome: {alert.examOutcome || 'Resolved'}
              </p>
              {alert.examNotes && <p className="mt-1 text-ink/90">{alert.examNotes}</p>}
              {alert.medicationAction && (
                <p className="mt-1 text-muted">Action: {alert.medicationAction}</p>
              )}
            </div>
          )}
          <p className="mono-nums mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Audit Timeline
          </p>
          <AlertTimeline timeline={alert.timeline || []} />
        </div>
      )}
    </article>
  );
}

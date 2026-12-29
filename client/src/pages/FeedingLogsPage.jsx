import { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Clock, Download, Flame, Lock } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { formatTimeShort, getTodayDateKey } from '../utils/formatters.js';

export default function FeedingLogsPage() {
  const { isAdmin } = useAuth();
  const { cameras, updateFeedingStatus } = useCameraFocus();
  const { subscribe, pushToast } = useSocket();

  const [selectedDate, setSelectedDate] = useState(getTodayDateKey());
  const [statusFilter, setStatusFilter] = useState('all');
  const [cameraFilter, setCameraFilter] = useState('');
  const [dailyData, setDailyData] = useState({ records: [], summary: { total: 0, fed: 0, pending: 0, completionPct: 0 } });
  const [historyData, setHistoryData] = useState({ dailySummaries: [], streakDays: 0, logs: [] });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dayRes, histRes] = await Promise.all([
        api.get('/feeding', { params: { date: selectedDate } }),
        api.get('/feeding/history', {
          params: {
            ...(cameraFilter ? { cameraId: cameraFilter } : {}),
            ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          },
        }),
      ]);
      setDailyData(dayRes.data);
      setHistoryData(histRes.data);
    } catch {
      pushToast({ type: 'alert', title: 'Error', message: 'Failed to load feeding logs.' });
    } finally {
      setLoading(false);
    }
  }, [selectedDate, cameraFilter, statusFilter, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const unsub = subscribe('feeding:updated', () => {
      loadData();
    });
    return unsub;
  }, [subscribe, loadData]);

  const handleToggleRow = async (record) => {
    if (!isAdmin) return;
    try {
      await updateFeedingStatus(record.cameraId, {
        dateKey: selectedDate,
        isFed: !record.isFed,
        quantity: record.quantity || '',
        notes: record.notes || '',
      });
      loadData();
    } catch (err) {
      pushToast({
        type: 'alert',
        title: 'Update failed',
        message: err.response?.data?.message || 'Unable to toggle feeding check.',
      });
    }
  };

  const handleExportCsv = async () => {
    if (!isAdmin) return;
    setExporting(true);
    try {
      const res = await api.get('/feeding/export', {
        params: {
          ...(cameraFilter ? { cameraId: cameraFilter } : {}),
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wildwatch-feeding-logs-${selectedDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ type: 'success', title: 'CSV Exported', message: 'Feeding history downloaded.' });
    } catch {
      pushToast({ type: 'alert', title: 'Export failed', message: 'Unable to export CSV.' });
    } finally {
      setExporting(false);
    }
  };

  const filteredRecords = dailyData.records.filter((r) => {
    if (cameraFilter && String(r.cameraId) !== cameraFilter) return false;
    if (statusFilter === 'fed' && !r.isFed) return false;
    if (statusFilter === 'unfed' && r.isFed) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-[1480px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            {isAdmin ? 'Feeding Logs & History' : 'Daily Feeding Summary'}
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            {isAdmin
              ? 'Persistent daily feeding checklists per enclosure, completion streaks, and CSV export.'
              : 'Read-only daily feeding visibility across sanctuary enclosures.'}
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg border border-healthy/45 bg-healthy/15 px-3.5 py-2 text-xs font-semibold text-healthy transition hover:bg-healthy/25 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-muted">
            <Lock className="h-3.5 w-3.5" /> Read-Only Access
          </span>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4 shadow-panel">
          <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
            Date Completion
          </p>
          <p className="mono-nums mt-1 text-2xl font-semibold text-healthy">
            {dailyData.summary.completionPct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-healthy transition-all"
              style={{ width: `${dailyData.summary.completionPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 shadow-panel">
          <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">Fed</p>
          <p className="mono-nums mt-1 text-2xl font-semibold text-ink">
            {dailyData.summary.fed}{' '}
            <span className="text-sm font-normal text-muted">/ {dailyData.summary.total}</span>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4 shadow-panel">
          <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
            Missed / Pending
          </p>
          <p className="mono-nums mt-1 text-2xl font-semibold text-amberops">
            {dailyData.summary.pending}
          </p>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-4 shadow-panel">
          <div>
            <p className="mono-nums text-[10px] uppercase tracking-wider text-muted">
              Active Streak
            </p>
            <p className="mono-nums mt-1 text-2xl font-semibold text-ink">
              {historyData.streakDays}d
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amberops/30 bg-amberops/10 text-amberops">
            <Flame className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-panel">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="mono-nums rounded-lg border border-line bg-elevated/60 px-2.5 py-1.5 text-xs text-ink focus:border-healthy/50 focus:outline-none"
          />
        </div>

        <select
          value={cameraFilter}
          onChange={(e) => setCameraFilter(e.target.value)}
          className="rounded-lg border border-line bg-elevated/60 px-2.5 py-1.5 text-xs text-ink focus:outline-none"
        >
          <option value="">All Enclosures</option>
          {cameras.map((cam) => (
            <option key={cam._id} value={cam._id}>
              {cam.cameraCode} — {cam.enclosureName}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-lg border border-line bg-elevated p-0.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'fed', label: 'Fed' },
            { id: 'unfed', label: 'Unfed' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                statusFilter === opt.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Checklist Table */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">
            Feeding Checklist · <span className="mono-nums text-muted">{selectedDate}</span>
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-elevated/50 text-[10px] uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5 font-semibold">Camera</th>
                <th className="px-4 py-2.5 font-semibold">Enclosure &amp; Species</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Time</th>
                <th className="px-4 py-2.5 font-semibold">Quantity / Notes</th>
                <th className="px-4 py-2.5 font-semibold">Marked By</th>
                {isAdmin && <th className="px-4 py-2.5 text-right font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-4 py-8 text-center text-muted">
                    Loading records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-4 py-8 text-center text-muted">
                    No records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.cameraId} className="hover:bg-elevated/35">
                    <td className="mono-nums whitespace-nowrap px-4 py-3 font-medium text-drone">{rec.cameraCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{rec.enclosureName}</p>
                      <p className="text-[11px] text-muted">{rec.species}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                          rec.isFed
                            ? 'border-healthy/35 bg-healthy/10 text-healthy'
                            : 'border-amberops/35 bg-amberops/10 text-amberops'
                        }`}
                      >
                        {rec.isFed ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {rec.isFed ? 'Fed' : 'Unfed'}
                      </span>
                    </td>
                    <td className="mono-nums whitespace-nowrap px-4 py-3 text-muted">
                      {rec.fedAt ? formatTimeShort(rec.fedAt) : '—'}
                    </td>
                    <td className="max-w-[260px] px-4 py-3 text-muted">
                      {rec.quantity ? <span className="font-medium text-ink">{rec.quantity}</span> : null}
                      {rec.quantity && rec.notes ? ' · ' : null}
                      {rec.notes || (!rec.quantity ? '—' : '')}
                    </td>
                    <td className="px-4 py-3 text-muted">{rec.markedBy?.name || '—'}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleRow(rec)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                            rec.isFed
                              ? 'border-line bg-elevated text-muted hover:text-amberops'
                              : 'border-healthy/40 bg-healthy/15 text-healthy hover:bg-healthy/25'
                          }`}
                        >
                          {rec.isFed ? 'Mark Unfed' : 'Mark Fed'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Day History Summary */}
      {isAdmin && historyData.dailySummaries?.length > 0 && (
        <div className="rounded-xl border border-line bg-surface p-4 shadow-panel">
          <h2 className="text-sm font-semibold text-ink">Recent Daily History</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {historyData.dailySummaries.slice(0, 8).map((day) => (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDate(day.dateKey)}
                className={`rounded-lg border p-3 text-left transition ${
                  selectedDate === day.dateKey
                    ? 'border-healthy/50 bg-healthy/10'
                    : 'border-line bg-elevated/45 hover:bg-elevated'
                }`}
              >
                <p className="mono-nums text-xs font-semibold text-ink">{day.dateKey}</p>
                <p className="mono-nums mt-1 text-[11px] text-muted">
                  {day.fed} / {day.totalCameras} fed ({day.completionPct}%)
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-healthy"
                    style={{ width: `${day.completionPct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

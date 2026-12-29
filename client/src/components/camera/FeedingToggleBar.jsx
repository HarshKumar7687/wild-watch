import { useState } from 'react';
import { Check, Clock, Lock, NotebookPen, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { formatTimeShort } from '../../utils/formatters.js';

export default function FeedingToggleBar({ camera, expanded = false }) {
  const { isAdmin } = useAuth();
  const { updateFeedingStatus } = useCameraFocus();

  const feeding = camera?.todayFeeding || {};
  const isFed = Boolean(feeding.isFed);

  const [saving, setSaving] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [quantity, setQuantity] = useState(feeding.quantity || '');
  const [notes, setNotes] = useState(feeding.notes || '');
  const [error, setError] = useState('');

  const handleToggle = async (e) => {
    e.stopPropagation();
    if (!isAdmin || saving) return;
    setSaving(true);
    setError('');
    try {
      await updateFeedingStatus(camera._id, {
        isFed: !isFed,
        quantity: quantity || feeding.quantity || '',
        notes: notes || feeding.notes || '',
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update feeding');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAdmin || saving) return;
    setSaving(true);
    setError('');
    try {
      await updateFeedingStatus(camera._id, {
        isFed: true,
        quantity,
        notes,
      });
      setEditingNote(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isAdmin ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggle}
              disabled={saving}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                isFed
                  ? 'border-healthy/40 bg-healthy/15 text-healthy hover:bg-healthy/20'
                  : 'border-amberops/40 bg-amberops/10 text-amberops hover:bg-amberops/20'
              }`}
            >
              {isFed ? <Check className="h-3.5 w-3.5" /> : <UtensilsCrossed className="h-3.5 w-3.5" />}
              <span>{saving ? 'Saving...' : isFed ? 'Fed Today' : 'Mark Fed'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuantity(feeding.quantity || '');
                setNotes(feeding.notes || '');
                setEditingNote((prev) => !prev);
              }}
              className="rounded-lg border border-line bg-elevated p-1.5 text-muted transition hover:text-ink"
              title="Add portion / feeding notes"
            >
              <NotebookPen className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              isFed
                ? 'border-healthy/30 bg-healthy/10 text-healthy'
                : 'border-amberops/30 bg-amberops/10 text-amberops'
            }`}
            title="Read-only for Aid Team accounts"
          >
            {isFed ? <Check className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            <span>{isFed ? 'Fed Today' : 'Pending Feed'}</span>
            <Lock className="ml-0.5 h-3 w-3 opacity-60" />
          </div>
        )}

        {/* Timestamp & marker meta */}
        <div className="min-w-0 text-right">
          {isFed ? (
            <p className="mono-nums truncate text-[10px] text-muted">
              Fed · {formatTimeShort(feeding.fedAt)}
              {expanded && feeding.markedBy?.name ? ` · ${feeding.markedBy.name}` : ''}
            </p>
          ) : (
            <p className="mono-nums text-[10px] text-amberops/90">Not Fed Yet</p>
          )}
        </div>
      </div>

      {/* Inline note preview if expanded or present */}
      {expanded && (feeding.quantity || feeding.notes) && !editingNote && (
        <p className="truncate rounded-md border border-line bg-elevated/70 px-2.5 py-1 text-[11px] text-muted">
          {feeding.quantity ? <span className="font-medium text-ink">{feeding.quantity}</span> : null}
          {feeding.quantity && feeding.notes ? ' — ' : null}
          {feeding.notes}
        </p>
      )}

      {/* Expandable portion / notes form (admin only) */}
      {isAdmin && editingNote && (
        <form
          onSubmit={handleSaveNote}
          className="space-y-2 rounded-lg border border-line bg-elevated/80 p-2.5"
        >
          <input
            type="text"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Quantity (e.g., 8 kg meat, water refilled)"
            className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (appetite, behavior during feed...)"
            className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingNote(false)}
              className="rounded-md border border-line px-2.5 py-1 text-[11px] text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-healthy px-2.5 py-1 text-[11px] font-semibold text-[#0B100E] transition hover:bg-emerald-400"
            >
              {saving ? 'Saving...' : 'Save & Mark Fed'}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-[11px] text-aid">{error}</p>}
    </div>
  );
}

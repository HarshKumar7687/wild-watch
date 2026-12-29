export function formatDistance(meters) {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatCoords(coords) {
  if (!Array.isArray(coords) || coords.length !== 2) return '—';
  const [lng, lat] = coords;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return '—';
  return `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
}

export function formatTimeShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export const ALERT_STATUS_META = {
  dispatched: { label: 'Dispatched', color: 'text-amberops border-amberops/30 bg-amberops/10' },
  en_route: { label: 'En Route', color: 'text-drone border-drone/30 bg-drone/10' },
  examining: { label: 'Examining', color: 'text-amberops border-amberops/40 bg-amberops/15' },
  escalated: { label: 'Escalated', color: 'text-aid border-aid/40 bg-aid/15' },
  resolved: { label: 'Resolved', color: 'text-healthy border-healthy/30 bg-healthy/10' },
};

export const SEVERITY_META = {
  normal: { label: 'Normal', color: 'text-drone border-drone/30 bg-drone/10' },
  urgent: { label: 'Urgent', color: 'text-amberops border-amberops/35 bg-amberops/10' },
  critical: { label: 'Critical', color: 'text-aid border-aid/40 bg-aid/15' },
};

export const AVAILABILITY_META = {
  available: { label: 'Available', dot: 'bg-healthy', badge: 'text-healthy border-healthy/30 bg-healthy/10' },
  busy: { label: 'Busy', dot: 'bg-amberops', badge: 'text-amberops border-amberops/30 bg-amberops/10' },
  offline: { label: 'Offline', dot: 'bg-muted', badge: 'text-muted border-line bg-elevated' },
};

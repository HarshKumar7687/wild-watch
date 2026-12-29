import { CheckCircle2, Clock, Radio, ShieldAlert, Siren, UserCheck } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters.js';

export default function AlertTimeline({ timeline = [] }) {
  if (!timeline.length) {
    return <p className="text-xs text-muted">No timeline events recorded yet.</p>;
  }

  const iconFor = (status) => {
    switch (status) {
      case 'resolved':
        return <CheckCircle2 className="h-3.5 w-3.5 text-healthy" />;
      case 'escalated':
        return <ShieldAlert className="h-3.5 w-3.5 text-aid" />;
      case 'en_route':
        return <Radio className="h-3.5 w-3.5 text-drone" />;
      case 'examining':
        return <UserCheck className="h-3.5 w-3.5 text-amberops" />;
      case 'dispatched':
        return <Siren className="h-3.5 w-3.5 text-amberops" />;
      default:
        return <Clock className="h-3.5 w-3.5 text-muted" />;
    }
  };

  return (
    <ol className="space-y-3 border-l border-line pl-4">
      {timeline.map((entry, idx) => (
        <li key={`${entry.timestamp || idx}-${idx}`} className="relative">
          <span className="absolute -left-[25px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-surface">
            {iconFor(entry.status)}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="mono-nums text-[10px] font-semibold uppercase tracking-wider text-ink">
              {String(entry.status || '').replace('_', ' ')}
            </span>
            <span className="mono-nums text-[10px] text-muted">
              {formatDateTime(entry.timestamp)}
            </span>
          </div>
          {entry.note && <p className="mt-0.5 text-xs text-muted">{entry.note}</p>}
          {entry.actorName && (
            <p className="mono-nums mt-0.5 text-[10px] text-muted/80">by {entry.actorName}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

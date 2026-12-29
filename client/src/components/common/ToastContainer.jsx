import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useSocket } from '../../context/SocketContext.jsx';

export default function ToastContainer() {
  const { toasts, dismissToast } = useSocket();
  const navigate = useNavigate();

  if (!toasts.length) return null;

  const styleFor = (type) => {
    switch (type) {
      case 'critical':
        return {
          wrap: 'border-aid/60 bg-surface shadow-float',
          icon: <ShieldAlert className="h-4 w-4 text-aid" />,
          title: 'text-aid',
        };
      case 'alert':
        return {
          wrap: 'border-amberops/50 bg-surface shadow-float',
          icon: <AlertTriangle className="h-4 w-4 text-amberops" />,
          title: 'text-amberops',
        };
      case 'success':
        return {
          wrap: 'border-healthy/40 bg-surface shadow-float',
          icon: <CheckCircle2 className="h-4 w-4 text-healthy" />,
          title: 'text-healthy',
        };
      default:
        return {
          wrap: 'border-line bg-surface shadow-float',
          icon: <Info className="h-4 w-4 text-drone" />,
          title: 'text-ink',
        };
    }
  };

  return (
    <div className="pointer-events-none fixed right-4 top-16 z-[1200] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const st = styleFor(toast.type);
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 transition-all ${st.wrap}`}
          >
            <div className="mt-0.5 shrink-0">{st.icon}</div>
            <div className="min-w-0 flex-1">
              <p className={`mono-nums text-[11px] font-semibold uppercase tracking-wide ${st.title}`}>
                {toast.title}
              </p>
              <p className="mt-0.5 text-xs text-ink/90">{toast.message}</p>
              {toast.actionPath && (
                <button
                  type="button"
                  onClick={() => {
                    navigate(toast.actionPath);
                    dismissToast(toast.id);
                  }}
                  className="mt-2 inline-flex items-center rounded-md border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-healthy/50"
                >
                  {toast.actionLabel || 'View'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-muted transition hover:bg-elevated hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

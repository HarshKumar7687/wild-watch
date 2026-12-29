import { NavLink } from 'react-router-dom';
import {
  Activity,
  Camera,
  ClipboardCheck,
  LogOut,
  MapPin,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';
import { AVAILABILITY_META } from '../../utils/formatters.js';

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, isAdmin, logout } = useAuth();
  const { activeAlerts, cameras } = useCameraFocus();

  const unfedCount = cameras.filter((c) => !c.todayFeeding?.isFed).length;
  const availMeta = AVAILABILITY_META[user?.availability] || AVAILABILITY_META.available;

  const navItems = [
    { to: '/', label: 'Monitoring Wall', icon: Camera, end: true },
    { to: '/map', label: 'Sanctuary Map', icon: MapPin },
    ...(isAdmin
      ? [
          {
            to: '/feeding-logs',
            label: 'Feeding Logs',
            icon: ClipboardCheck,
            badge: unfedCount > 0 ? unfedCount : null,
            badgeColor: 'bg-amberops/15 text-amberops border-amberops/30',
          },
        ]
      : [
          {
            to: '/feeding-logs',
            label: 'Feeding Summary',
            icon: ClipboardCheck,
          },
        ]),
    {
      to: '/alerts',
      label: 'Aid Alerts',
      icon: Siren,
      badge: activeAlerts.length > 0 ? activeAlerts.length : null,
      badgeColor: 'bg-aid/15 text-aid border-aid/35',
    },
    ...(user?.role === 'aid_team'
      ? [{ to: '/aid-dashboard', label: 'My Dispatch Queue', icon: ShieldAlert }]
      : []),
    ...(isAdmin ? [{ to: '/fleet', label: 'Fleet Manager', icon: Activity }] : []),
  ];

  const sidebarContent = (
    <aside className="flex h-full w-64 flex-col border-r border-line bg-surface">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-healthy/30 bg-healthy/10 text-healthy">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M12 3L4 7v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V7l-8-4z" />
              <circle cx="12" cy="11.5" r="2.6" />
              <path d="M12 14.1V17" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-ink">WildWatch</p>
            <p className="mono-nums text-[10px] uppercase tracking-widest text-muted">
              Reserve Ops
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-ink lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mono-nums mb-2 px-2.5 text-[10px] font-medium uppercase tracking-widest text-muted">
          Operations
        </p>
        {navItems.map(({ to, label, icon: Icon, badge, badgeColor, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `group flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'border-healthy/30 bg-healthy/10 text-ink'
                  : 'border-transparent text-muted hover:bg-elevated hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${isActive ? 'text-healthy' : 'text-muted group-hover:text-ink'}`} />
                  <span>{label}</span>
                </span>
                {badge !== null && badge !== undefined && (
                  <span
                    className={`mono-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border px-1.5 text-[10px] font-semibold ${badgeColor}`}
                  >
                    {badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Active account footer */}
      <div className="border-t border-line p-3">
        <div className="rounded-xl border border-line bg-elevated/60 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink">{user?.name}</p>
              <p className="mono-nums mt-0.5 truncate text-[10px] uppercase tracking-wider text-muted">
                {isAdmin ? 'Admin / Owner' : `Aid Team · ${user?.teamCode || 'UNIT'}`}
              </p>
            </div>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${availMeta.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${availMeta.dot}`} />
              {availMeta.label}
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-aid/40 hover:text-aid"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop rail */}
      <div className="hidden lg:block">{sidebarContent}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[1100] flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Menu, Moon, Radio, Siren, Sun, Wifi, WifiOff } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';

export default function TopBar({ onOpenSidebar }) {
  const { isDark, toggleTheme } = useTheme();
  const { connected } = useSocket();
  const { cameras, activeCameraId, openSendAid, activeAlerts } = useCameraFocus();
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const focusedCam = cameras.find((c) => c._id === activeCameraId) || null;

  return (
    <header className="glass-panel sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg border border-line bg-surface p-2 text-muted hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Focused enclosure indicator */}
        <div className="hidden min-w-0 items-center gap-2 rounded-lg border border-line bg-surface/80 px-3 py-1.5 sm:flex">
          <Radio className="h-3.5 w-3.5 shrink-0 text-drone" />
          <span className="mono-nums text-[10px] uppercase tracking-wider text-muted">Focus</span>
          <span className="truncate text-xs font-medium text-ink">
            {focusedCam ? `${focusedCam.cameraCode} · ${focusedCam.enclosureName}` : 'All Sectors'}
          </span>
        </div>

        {/* Socket sync status */}
        <div
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium md:inline-flex ${
            connected
              ? 'border-healthy/30 bg-healthy/10 text-healthy'
              : 'border-amberops/30 bg-amberops/10 text-amberops'
          }`}
        >
          {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          <span className="mono-nums uppercase tracking-wide">{connected ? 'Live Sync' : 'Reconnecting'}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Live UTC / Local clock */}
        <div className="hidden text-right xl:block">
          <p className="mono-nums text-xs font-medium text-ink">
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p className="mono-nums text-[10px] text-muted">
            UTC {clock.toISOString().slice(11, 19)}
          </p>
        </div>

        {/* Theme switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Field Lab (Light)' : 'Switch to Night Reserve (Dark)'}
          className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition hover:bg-elevated"
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amberops" />
              <span className="hidden sm:inline">Field Lab</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-drone" />
              <span className="hidden sm:inline">Night Reserve</span>
            </>
          )}
        </button>

        {/* Persistent global Send Aid trigger */}
        <button
          type="button"
          onClick={() => openSendAid(activeCameraId)}
          className="hidden h-9 items-center gap-2 rounded-lg border border-aid/70 bg-aid px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-aid/40 sm:inline-flex"
        >
          <Siren className={`h-4 w-4 ${activeAlerts.length > 0 ? 'ops-pulse' : ''}`} />
          <span>Send Aid</span>
        </button>
      </div>
    </header>
  );
}

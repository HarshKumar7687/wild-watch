import { Eye, Flame, Moon, Sun, Activity } from 'lucide-react';
import { THERMAL_PALETTES } from '../../utils/thermalShader.js';

export default function ThermalControls({
  enabled,
  palette = 'ironbow',
  showMotion = true,
  lightingMode = 'day',
  onToggleThermal,
  onChangePalette,
  onToggleMotion,
  onToggleLighting,
  compact = false,
}) {
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? '' : 'gap-2'}`}>
      {/* Primary Thermal Mode Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleThermal?.();
        }}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
          enabled
            ? 'border-amberops/60 bg-amberops/15 text-amberops'
            : 'border-line bg-elevated text-ink hover:border-amberops/40 hover:text-amberops'
        }`}
        title="Toggle browser-side thermal vision (Shortcut: T)"
      >
        <Flame className="h-3.5 w-3.5" />
        <span>{enabled ? 'Thermal On' : 'Thermal'}</span>
      </button>

      {/* Day / Night Enclosure Lighting Toggle */}
      {onToggleLighting && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLighting();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-elevated px-2 py-1.5 text-xs font-medium text-muted transition hover:border-drone/40 hover:text-ink"
          title="Switch Day / Night enclosure lighting to test thermal contrast"
        >
          {lightingMode === 'night' ? (
            <>
              <Moon className="h-3.5 w-3.5 text-drone" />
              {!compact && <span className="mono-nums text-[10px] uppercase">Night</span>}
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-amberops" />
              {!compact && <span className="mono-nums text-[10px] uppercase">Day</span>}
            </>
          )}
        </button>
      )}

      {/* Expanded palette & motion controls (shown when thermal active or inside fullscreen) */}
      {!compact && enabled && (
        <>
          <div className="flex items-center rounded-lg border border-line bg-elevated p-0.5">
            {THERMAL_PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangePalette?.(p.id);
                }}
                className={`rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                  palette === p.id
                    ? 'bg-surface text-amberops shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMotion?.();
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
              showMotion
                ? 'border-drone/45 bg-drone/10 text-drone'
                : 'border-line bg-elevated text-muted hover:text-ink'
            }`}
            title="Highlight moving heat signatures"
          >
            <Activity className="h-3 w-3" />
            <span>Motion Box</span>
          </button>
        </>
      )}

      {!compact && !enabled && (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
          <Eye className="h-3 w-3" /> Visual
        </span>
      )}
    </div>
  );
}

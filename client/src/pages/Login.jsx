import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const DEMO_ACCOUNTS = [
  {
    label: 'Admin / Owner',
    sub: 'Full Monitoring & Feeding',
    email: 'admin@wildwatch.local',
    pass: 'Admin@123',
    badge: 'ADMIN',
  },
  {
    label: 'Aid Team Alpha',
    sub: 'North Sector Outpost',
    email: 'alpha@wildwatch.local',
    pass: 'Team@123',
    badge: 'ALPHA',
  },
  {
    label: 'Aid Team Bravo',
    sub: 'East Sector Station',
    email: 'bravo@wildwatch.local',
    pass: 'Team@123',
    badge: 'BRAVO',
  },
  {
    label: 'Aid Team Charlie',
    sub: 'South Sector Base',
    email: 'charlie@wildwatch.local',
    pass: 'Team@123',
    badge: 'CHARLIE',
  },
];

export default function Login() {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@wildwatch.local');
  const [password, setPassword] = useState('Admin@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const user = await login(email, password);
      navigate(user.role === 'aid_team' ? '/aid-dashboard' : '/', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to sign in. Confirm the backend server and MongoDB are running.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemo = (acct) => {
    setEmail(acct.email);
    setPassword(acct.pass);
    setError('');
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-canvas px-4 py-10 text-ink">
      {/* Subtle hairline topographic grid background */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--topo-grid) 1px, transparent 1px), linear-gradient(to bottom, var(--topo-grid) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />

      {/* Theme toggle corner */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed right-5 top-5 z-20 flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink shadow-panel transition hover:bg-elevated"
      >
        {isDark ? (
          <>
            <Sun className="h-3.5 w-3.5 text-amberops" />
            <span>Field Lab</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-drone" />
            <span>Night Reserve</span>
          </>
        )}
      </button>

      <div className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-float lg:grid-cols-12">
        {/* Left Briefing Panel */}
        <div className="flex flex-col justify-between border-b border-line bg-elevated/55 p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-healthy/35 bg-healthy/10 text-healthy">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M12 3L4 7v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V7l-8-4z" />
                  <circle cx="12" cy="11.5" r="2.6" />
                  <path d="M12 14.1V17" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-ink">WildWatch</h1>
                <p className="mono-nums text-[10px] uppercase tracking-widest text-muted">
                  Sanctuary Ops Console
                </p>
              </div>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-muted">
              Unified wildlife enclosure monitoring, browser-side night thermal vision, daily
              feeding verification, and GPS-routed emergency aid dispatch — built with zero
              external hardware dependencies.
            </p>

            <div className="mt-6 space-y-2.5">
              {[
                { label: '8 Simulated Fixed & Drone Feeds', color: 'bg-drone' },
                { label: 'Real-Time Ironbow Thermal Shader', color: 'bg-amberops' },
                { label: 'Daily Persistent Feeding Checklist', color: 'bg-healthy' },
                { label: 'Nearest-Team GPS Aid Dispatch', color: 'bg-aid' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2.5 text-xs text-ink/90">
                  <span className={`h-2 w-2 rounded-full ${item.color}`} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 rounded-lg border border-line bg-surface/80 px-3 py-2 text-[11px] text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-healthy" />
            <span className="mono-nums">JWT Secured · 2 Roles (Admin &amp; Aid Team)</span>
          </div>
        </div>

        {/* Right Login Form + Demo Chips */}
        <div className="p-8 lg:col-span-7">
          <h2 className="text-lg font-semibold text-ink">Sign in to Command Room</h2>
          <p className="mt-1 text-xs text-muted">
            Enter your credentials or click a seeded demo profile below.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mono-nums mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-line bg-elevated/50 py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
                  placeholder="admin@wildwatch.local"
                />
              </div>
            </div>

            <div>
              <label className="mono-nums mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-line bg-elevated/50 py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-healthy/60 focus:outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-aid/40 bg-aid/10 px-3 py-2 text-xs text-aid">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-healthy py-2.5 text-sm font-semibold text-[#0B100E] transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : 'Enter WildWatch'}
            </button>
          </form>

          {/* One-click Demo Fill Chips */}
          <div className="mt-7 border-t border-line pt-5">
            <p className="mono-nums mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted">
              One-Click Demo Credentials
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acct) => {
                const selected = email === acct.email;
                return (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => applyDemo(acct)}
                    className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition ${
                      selected
                        ? 'border-healthy/60 bg-healthy/10'
                        : 'border-line bg-elevated/50 hover:border-line/90 hover:bg-elevated'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{acct.label}</span>
                      <span
                        className={`mono-nums rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          acct.badge === 'ADMIN'
                            ? 'bg-healthy/15 text-healthy'
                            : 'bg-drone/15 text-drone'
                        }`}
                      >
                        {acct.badge}
                      </span>
                    </div>
                    <span className="mono-nums mt-0.5 text-[10px] text-muted">{acct.email}</span>
                    <span className="mono-nums text-[9.5px] text-muted/80">Pass: {acct.pass}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

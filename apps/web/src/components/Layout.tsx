import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { WarningLines } from './WarningLines';
import { Mascot } from '../mascot/Mascot';
import { useSettings } from '../api/queries';

const ICONS: Record<string, JSX.Element> = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  tasks: <><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" /></>,
  goals: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  rewards: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" /><path d="M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
};

const MAIN_NAV = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/tasks', label: 'Tasks', icon: 'tasks' },
  { to: '/goals', label: 'Goals', icon: 'goals' },
  { to: '/rewards', label: 'Rewards', icon: 'rewards' },
];
const SETTINGS_NAV = { to: '/settings', label: 'Settings', icon: 'settings', end: false };

function RailLink({ to, label, icon, end }: { to: string; label: string; icon: string; end?: boolean }) {
  return (
    <NavLink
      to={to} end={end} aria-label={label} title={label}
      className={({ isActive }) =>
        `grid h-12 w-12 place-items-center rounded-[14px] transition-colors ${isActive ? 'bg-pri-soft text-pri' : 'text-[#3b3f5c] hover:bg-[#f3f2fb]'}`
      }
    >
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICONS[icon]}
      </svg>
    </NavLink>
  );
}

export function Layout() {
  const { settings, loaded: settingsLoaded } = useSettings();
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 50);
    return () => clearTimeout(t);
  }, [hash, pathname]);

  return (
    <div className="flex min-h-screen min-w-0">
      <aside className="sticky top-0 z-40 flex h-screen w-[84px] shrink-0 flex-col items-center gap-1.5 border-r border-[#f0f1f7] bg-white py-6">
        <div className="mb-8 grid h-11 w-11 place-items-center rounded-[14px] bg-gradient-to-br from-[#6b4ff0] to-pri-dark text-base font-extrabold tracking-wide text-white" aria-hidden="true">PH</div>
        <nav aria-label="Main" className="flex flex-col items-center gap-1.5">
          {MAIN_NAV.map((n) => <RailLink key={n.to} {...n} />)}
        </nav>
        <div className="flex-1" />
        <RailLink {...SETTINGS_NAV} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-4 pb-2 pt-6 sm:px-9">
          <div className="text-base font-extrabold tracking-tight">Productivity Hub</div>
        </header>
        <main className="min-w-0 flex-1 px-4 pb-8 pt-3 sm:px-9">
          <div className="mb-4 empty:hidden"><WarningLines /></div>
          <Outlet />
        </main>
      </div>
      {settingsLoaded && settings.mascotEnabled && <Mascot />}
    </div>
  );
}

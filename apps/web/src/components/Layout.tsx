import { useEffect, type MouseEvent } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { WarningLines } from './WarningLines';
import { Mascot } from '../mascot/Mascot';
import { useSettings } from '../api/queries';
import { DashboardIcon, GoalsIcon, RewardsIcon, SettingsIcon, TasksIcon } from './icons';

const ICONS: Record<string, JSX.Element> = {
  dashboard: <DashboardIcon />, tasks: <TasksIcon />, goals: <GoalsIcon />, rewards: <RewardsIcon />, settings: <SettingsIcon />,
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
        `grid h-12 w-12 place-items-center rounded-[14px] transition duration-150 hover:scale-110 active:scale-95 ${isActive ? 'bg-pri-soft text-pri' : 'text-[#3b3f5c] hover:bg-[#f3f2fb]'}`
      }
    >
      {ICONS[icon]}
    </NavLink>
  );
}

/** Skip link: moves focus to <main> without touching the router location. */
function skipToContent(e: MouseEvent) {
  e.preventDefault();
  document.getElementById('main')?.focus();
}

export function Layout() {
  const { settings, loaded: settingsLoaded } = useSettings();
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 50);
    return () => clearTimeout(t);
  }, [hash, pathname]);

  return (
    <div className="flex min-h-screen min-w-0">
      <a
        href="#main" onClick={skipToContent}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-ctl focus:bg-pri focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <nav aria-label="Main" className="sticky top-0 z-40 flex h-screen w-[84px] self-start shrink-0 flex-col items-center gap-1.5 border-r border-[#f0f1f7] bg-white py-6">
        <div className="mb-8 grid h-11 w-11 place-items-center rounded-[14px] bg-gradient-to-br from-[#6b4ff0] to-pri-dark text-base font-extrabold tracking-wide text-white" aria-hidden="true">PH</div>
        <ul className="flex flex-col items-center gap-1.5">
          {MAIN_NAV.map((n) => <li key={n.to}><RailLink {...n} /></li>)}
        </ul>
        <div className="flex-1" />
        <RailLink {...SETTINGS_NAV} />
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-4 pb-2 pt-6 sm:px-9">
          <div className="text-base font-extrabold tracking-tight">Productivity Hub</div>
        </header>
        <main id="main" tabIndex={-1} className="relative min-w-0 flex-1 px-4 pb-8 pt-3 outline-none sm:px-9">
          <div className="mb-4 empty:hidden"><WarningLines /></div>
          <div key={pathname} className="page-enter"><Outlet /></div>
        </main>
      </div>
      {settingsLoaded && settings.mascotEnabled && <Mascot />}
    </div>
  );
}

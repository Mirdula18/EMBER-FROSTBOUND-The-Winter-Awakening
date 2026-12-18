import clsx from 'clsx';
import {
  Flame,
  Gamepad2,
  Home,
  LayoutDashboard,
  Map,
  PawPrint,
  PlusCircle,
  Snowflake,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { isMockMode } from '../lib/api';
import { Badge } from './Badge';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Explore',
    items: [
      { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/app/log', label: 'Log Activity', icon: PlusCircle },
      { to: '/app/map', label: 'Winter Map', icon: Map },
      { to: '/app/hub', label: 'Game Hub', icon: Gamepad2 },
    ],
  },
  {
    label: 'Your world',
    items: [
      { to: '/app/creatures', label: 'Creatures', icon: PawPrint },
      { to: '/app/settlement', label: 'Settlement', icon: Home },
      { to: '/app/profile', label: 'Profile', icon: UserRound },
    ],
  },
];

const ALL_ITEMS = GROUPS.flatMap((group) => group.items);

function navClass({ isActive }: { isActive: boolean }): string {
  return clsx(
    'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
    isActive
      ? 'bg-frost-700/30 text-snow shadow-inner shadow-white/5'
      : 'text-frost-100/60 hover:bg-frost-400/10 hover:text-snow',
  );
}

export function AppLayout() {
  return (
    <div className="aurora-sky min-h-screen text-frost-100">
      <div className="app-atmosphere" aria-hidden="true" />
      <header className="sticky top-0 z-40 border-b border-frost-400/10 bg-night-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="group flex items-center gap-3" aria-label="EMBER FROSTBOUND home">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-aurora-400/20 bg-gradient-to-br from-frost-700/80 to-night-900 text-aurora-300 transition group-hover:border-aurora-400/45">
              <Snowflake size={19} strokeWidth={1.8} aria-hidden="true" />
              <Flame
                size={11}
                strokeWidth={2}
                className="absolute -right-1 -bottom-1 text-ember-400"
                aria-hidden="true"
              />
            </span>
            <span className="font-display text-lg leading-none font-semibold tracking-tight text-snow sm:text-xl">
              EMBER<span className="text-ember-400">:</span> FROSTBOUND
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Badge tone={isMockMode ? 'aurora' : 'frost'} className="hidden sm:inline-flex">
              {isMockMode ? 'Local demo' : 'Connected'}
            </Badge>
            <Link
              to="/app/profile"
              className="icon-tile h-9 w-9 rounded-xl text-frost-200 transition hover:border-frost-400/40 hover:text-snow"
              aria-label="Open profile"
            >
              <UserRound size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="lg:grid lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-8">
          <aside className="hidden lg:block">
            <nav className="panel-plain sticky top-24 space-y-6 p-3" aria-label="Main navigation">
              {GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.2em] text-frost-100/35 uppercase">
                    {group.label}
                  </p>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-ember-400" />
                            )}
                            <item.icon size={17} strokeWidth={1.8} aria-hidden="true" />
                            {item.label}
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          <div className="min-w-0">
            <nav className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-frost-400/10 bg-night-950/45 p-1.5 lg:hidden" aria-label="Main navigation">
              {ALL_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    clsx(
                      'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold',
                      isActive ? 'bg-frost-700/40 text-snow' : 'text-frost-100/60',
                    )
                  }
                >
                  <item.icon size={15} aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <main className="min-w-0 pb-8">
              <Outlet />
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}

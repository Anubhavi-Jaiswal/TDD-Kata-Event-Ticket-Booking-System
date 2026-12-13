import { Link, NavLink, Outlet } from 'react-router';
import { Brand } from '../components/Brand.tsx';
import { cx } from '../utils/cx.ts';

const navItems = [
  { to: '/', label: 'Discover', end: true },
  { to: '/bookings', label: 'My bookings', end: false },
];

export function MainLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
        {/* Phones: brand + account links on row one, navigation on row two. */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 sm:h-16 sm:flex-nowrap sm:px-6">
          <div className="py-3 sm:py-0">
            <Brand />
          </div>
          <nav
            aria-label="Primary"
            className="order-last -mx-3 flex w-full items-center gap-1 pb-2 sm:order-none sm:mx-0 sm:w-auto sm:pb-0"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive ? 'bg-subtle text-ink' : 'text-muted hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-muted hover:text-ink"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-ink px-4 py-2 text-sm font-medium whitespace-nowrap text-paper hover:bg-ink/85"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">
          Encore · Event ticket booking
        </div>
      </footer>
    </div>
  );
}

import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { Brand } from '../components/Brand.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { User } from '../types/api.ts';
import { cx } from '../utils/cx.ts';

function navItemsFor(user: User | null) {
  return [
    { to: '/', label: 'Discover', end: true },
    ...(user ? [{ to: '/bookings', label: 'My bookings', end: false }] : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin', end: false }] : []),
  ];
}

export function MainLayout() {
  const { user, checking, logout } = useAuth();
  const navigate = useNavigate();
  const navItems = navItemsFor(user);

  // Leave first, then end the session: clearing the user while a protected page is still on
  // screen lets its guard redirect to /login. Router navigations are React transitions, so
  // awaiting navigate() is not enough in a real browser; flushSync commits the new page
  // synchronously before the session is cleared.
  function handleLogout() {
    void navigate('/', { flushSync: true });
    logout();
  }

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
            {checking ? null : user ? (
              <>
                <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-muted hover:text-ink"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Log out
                </button>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      </header>

      {/* Scroll margins match the sticky header (two rows on phones), so jumps land below it.
          No focus ring: <main> receives focus on page changes but is not a control. */}
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 scroll-mt-26 px-4 py-10 focus:outline-none sm:scroll-mt-17 sm:px-6"
      >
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

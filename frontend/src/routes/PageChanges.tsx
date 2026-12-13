import { useEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';

/**
 * Root route wrapper for what a full page load would do on navigation, which a
 * single-page app has to do itself:
 * - scroll: new pages start at the top, Back restores the old position (ScrollRestoration);
 *   navigations that only update the current page pass `preventScrollReset`
 * - focus: moving to another page puts focus on its <main>, so keyboard and screen-reader
 *   users start there instead of on <body>. Query-only changes (a search) and the first
 *   load leave focus alone.
 */
export function PageChanges() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

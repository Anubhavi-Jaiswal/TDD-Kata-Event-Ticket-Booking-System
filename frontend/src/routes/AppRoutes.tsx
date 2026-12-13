import type { RouteObject } from 'react-router';
import { AuthLayout } from '../layouts/AuthLayout.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { MainLayout } from '../layouts/MainLayout.tsx';
import { DiscoverPage } from '../pages/DiscoverPage.tsx';
import { EventDetailsPage } from '../pages/EventDetailsPage.tsx';
import { MyBookingsPage } from '../pages/MyBookingsPage.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { AdminRoute, GuestRoute, ProtectedRoute } from './guards.tsx';
import { PageChanges } from './PageChanges.tsx';

/*
 * Login, sign-up and the admin dashboard load on demand: they are the only pages that use
 * the form libraries (react-hook-form, zod), so browsing and booking never download them.
 */
const loginPage = async () => ({ Component: (await import('../pages/LoginPage.tsx')).LoginPage });
const registerPage = async () => ({
  Component: (await import('../pages/RegisterPage.tsx')).RegisterPage,
});
const adminPage = async () => ({
  Component: (await import('../pages/AdminDashboardPage.tsx')).AdminDashboardPage,
});

/** Shown on a first visit straight to a lazy page, until its code arrives. */
const pageLoading = (
  <div className="grid min-h-dvh place-items-center text-accent">
    <Spinner label="Loading page" />
  </div>
);

/**
 * The whole URL map in one place. Exported as data so tests can mount it in a memory
 * router at any URL. Guards: ProtectedRoute (logged in), AdminRoute (ADMIN), GuestRoute
 * (logged out). The API enforces the same rules; the guards only shape the UI.
 */
export const routes: RouteObject[] = [
  {
    element: <PageChanges />,
    hydrateFallbackElement: pageLoading,
    children: [
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <DiscoverPage /> },
          { path: 'events/:id', element: <EventDetailsPage /> },
          {
            element: <ProtectedRoute />,
            children: [
              { path: 'bookings', element: <MyBookingsPage /> },
              {
                element: <AdminRoute />,
                children: [{ path: 'admin', lazy: adminPage }],
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestRoute />,
            children: [
              { path: 'login', lazy: loginPage },
              { path: 'register', lazy: registerPage },
            ],
          },
        ],
      },
    ],
  },
];

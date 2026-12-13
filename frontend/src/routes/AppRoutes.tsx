import type { RouteObject } from 'react-router';
import { AuthLayout } from '../layouts/AuthLayout.tsx';
import { MainLayout } from '../layouts/MainLayout.tsx';
import { AdminDashboardPage } from '../pages/AdminDashboardPage.tsx';
import { DiscoverPage } from '../pages/DiscoverPage.tsx';
import { EventDetailsPage } from '../pages/EventDetailsPage.tsx';
import { LoginPage } from '../pages/LoginPage.tsx';
import { MyBookingsPage } from '../pages/MyBookingsPage.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { RegisterPage } from '../pages/RegisterPage.tsx';
import { AdminRoute, GuestRoute, ProtectedRoute } from './guards.tsx';

/**
 * The whole URL map in one place. Exported as data so tests can mount it in a memory
 * router at any URL. Guards: ProtectedRoute (logged in), AdminRoute (ADMIN), GuestRoute
 * (logged out). The API enforces the same rules; the guards only shape the UI.
 */
export const routes: RouteObject[] = [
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
            children: [{ path: 'admin', element: <AdminDashboardPage /> }],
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
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
        ],
      },
    ],
  },
];

import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

function SessionCheck() {
  return (
    <div className="grid place-items-center py-24 text-muted">
      <Spinner label="Checking your session" />
    </div>
  );
}

/** Children need a logged-in user; others go to /login and come back afterwards. */
export function ProtectedRoute() {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return <SessionCheck />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

/** Children need an ADMIN. Use inside ProtectedRoute. The API enforces this too. */
export function AdminRoute() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <Outlet /> : <AdminsOnly />;
}

function AdminsOnly() {
  useDocumentTitle('Admins only');
  return (
    <EmptyState
      icon={<ShieldAlert className="size-10" aria-hidden="true" />}
      title="Admins only"
      description="This area is for event administrators. Your account doesn't have access."
      action={
        <Link to="/" className="font-medium text-accent hover:underline">
          Back to events
        </Link>
      }
    />
  );
}

/** Login and sign-up pages: a logged-in user has no business there. */
export function GuestRoute() {
  const { user, checking } = useAuth();
  if (checking) return <SessionCheck />;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

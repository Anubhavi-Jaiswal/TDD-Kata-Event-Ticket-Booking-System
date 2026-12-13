import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <EmptyState
      icon={<Compass className="size-10" aria-hidden="true" />}
      title="Page not found"
      description="The page you were looking for doesn't exist or has moved."
      action={
        <Link
          to="/"
          className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Browse events
        </Link>
      }
    />
  );
}

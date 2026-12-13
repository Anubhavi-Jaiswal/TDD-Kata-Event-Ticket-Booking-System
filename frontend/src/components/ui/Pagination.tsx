import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '../../types/api.ts';
import { Button } from './Button.tsx';

export function Pagination({
  meta,
  onPage,
}: {
  meta: PaginationMeta;
  onPage: (page: number) => void;
}) {
  if (meta.totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-3">
      <Button
        variant="secondary"
        size="sm"
        aria-label="Previous page"
        disabled={!meta.hasPrevPage}
        onClick={() => onPage(meta.page - 1)}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Previous
      </Button>
      <span className="text-sm text-muted" aria-live="polite">
        Page {meta.page} of {meta.totalPages}
      </span>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Next page"
        disabled={!meta.hasNextPage}
        onClick={() => onPage(meta.page + 1)}
      >
        Next
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}

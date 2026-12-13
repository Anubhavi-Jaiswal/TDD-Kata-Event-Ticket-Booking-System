import { Ticket, TriangleAlert } from 'lucide-react';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { bookingsApi } from '../api/bookings.ts';
import { toApiError } from '../api/client.ts';
import { BookingCard } from '../components/bookings/BookingCard.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { useMyBookings } from '../hooks/useMyBookings.ts';
import type { Booking } from '../types/api.ts';
import { isCancellable } from '../utils/bookings.ts';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-10 first:mt-0">
      <h2 id={id} className="mb-4 text-2xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function MyBookingsPage() {
  const { state, reload, replace } = useMyBookings();
  const toast = useToast();
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  // The booking just cancelled. Its Cancel button (where the dialog would return focus)
  // is gone once it moves to "Past", so focus goes to the booking itself.
  const [moved, setMoved] = useState<{ id: string } | null>(null);

  useEffect(() => {
    if (moved)
      document.querySelector<HTMLElement>(`[data-booking-id="${CSS.escape(moved.id)}"]`)?.focus();
  }, [moved]);

  async function confirmCancel() {
    if (!toCancel) return;
    setCancelling(true);
    try {
      replace(await bookingsApi.cancel(toCancel.id));
      setMoved({ id: toCancel.id });
      toast.success('Booking cancelled. Your seats have been released.');
    } catch (error) {
      toast.error(toApiError(error).message);
      void reload();
    } finally {
      setCancelling(false);
      setToCancel(null);
    }
  }

  const header = <PageHeader title="My bookings" description="Your upcoming and past bookings." />;

  if (state.status === 'loading') {
    return (
      <>
        {header}
        <div className="grid place-items-center py-16 text-muted">
          <Spinner label="Loading your bookings" />
        </div>
      </>
    );
  }

  if (state.status === 'error') {
    return (
      <>
        {header}
        <EmptyState
          icon={<TriangleAlert className="size-10" aria-hidden="true" />}
          title="Couldn’t load your bookings"
          description={state.error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      </>
    );
  }

  if (state.bookings.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={<Ticket className="size-10" aria-hidden="true" />}
          title="No bookings yet"
          description="When you book tickets, they'll show up here."
          action={
            <Link
              to="/"
              className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Browse events
            </Link>
          }
        />
      </>
    );
  }

  const upcoming = state.bookings.filter(isCancellable);
  const others = state.bookings.filter((b) => !isCancellable(b));

  return (
    <>
      {header}
      <Section title="Upcoming">
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">No upcoming bookings.</p>
        ) : (
          <div className="space-y-3">
            {upcoming.map((b) => (
              <BookingCard key={b.id} booking={b} onCancel={setToCancel} />
            ))}
          </div>
        )}
      </Section>
      {others.length > 0 && (
        <Section title="Past and cancelled">
          <div className="space-y-3">
            {others.map((b) => (
              <BookingCard key={b.id} booking={b} onCancel={setToCancel} />
            ))}
          </div>
        </Section>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        title="Cancel this booking?"
        message={
          toCancel
            ? `Your ${toCancel.tickets} ${toCancel.tickets === 1 ? 'ticket' : 'tickets'} for ${toCancel.event.name} will be released. This can't be undone.`
            : ''
        }
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        busy={cancelling}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setToCancel(null)}
      />
    </>
  );
}

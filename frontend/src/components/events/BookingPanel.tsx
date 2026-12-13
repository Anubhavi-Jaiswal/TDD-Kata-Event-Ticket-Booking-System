import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { toApiError } from '../../api/client.ts';
import { eventsApi } from '../../api/events.ts';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import type { Event } from '../../types/api.ts';
import { cx } from '../../utils/cx.ts';
import { hasStarted } from '../../utils/formatDate.ts';
import { formatMoney, formatPrice, multiplyMoney } from '../../utils/formatMoney.ts';
import { seatStatus } from '../../utils/seats.ts';
import { Button } from '../ui/Button.tsx';
import { TicketSelector } from './TicketSelector.tsx';

export const MAX_TICKETS_PER_BOOKING = 10;

const toneText = {
  danger: 'text-danger',
  warning: 'text-warning',
  success: 'text-success',
} as const;

export function BookingPanel({
  event,
  onBooked,
  onRefused,
}: {
  event: Event;
  /** Called with the event as it is after the booking (seats taken). */
  onBooked: (event: Event) => void;
  /** The server refused: availability changed, so reload the event. */
  onRefused: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [quantity, setQuantity] = useState(1);
  const [booking, setBooking] = useState(false);
  // What was just booked, shown (and announced) in the panel's live region.
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const started = hasStarted(event.eventDate);
  const soldOut = event.availableSeats <= 0;
  const max = Math.max(1, Math.min(MAX_TICKETS_PER_BOOKING, event.availableSeats));
  const tickets = Math.min(quantity, max);
  const seats = seatStatus(event.availableSeats, event.totalSeats);

  async function book() {
    setBooking(true);
    try {
      await eventsApi.book(event.id, tickets);
      onBooked({ ...event, availableSeats: event.availableSeats - tickets });
      setConfirmation(
        `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${event.name}.`,
      );
    } catch (error) {
      toast.error(toApiError(error).message);
      setConfirmation(null);
      onRefused();
    } finally {
      setQuantity(1);
      setBooking(false);
    }
  }

  return (
    <section
      aria-labelledby="booking-panel-title"
      className="rounded-2xl border border-line bg-card p-6 shadow-lift lg:sticky lg:top-24"
    >
      <h2 id="booking-panel-title" className="text-xl font-semibold">
        Book tickets
      </h2>

      <div className="mt-4 flex items-baseline justify-between">
        <span className="font-display text-3xl font-semibold">
          {formatPrice(event.ticketPrice)}
        </span>
        <span className="text-sm text-muted">per ticket</span>
      </div>
      <p className={cx('mt-1 text-sm font-medium', toneText[seats.tone])}>{seats.label}</p>

      <div className="mt-6 border-t border-line pt-6">
        {started ? (
          <>
            <p className="mb-4 text-sm text-muted">This event has already started.</p>
            <Button size="lg" className="w-full" disabled>
              Booking closed
            </Button>
          </>
        ) : soldOut ? (
          <Button size="lg" className="w-full" disabled>
            Sold out
          </Button>
        ) : !user ? (
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-accent font-medium text-white hover:bg-accent-hover"
          >
            Log in to book
          </Link>
        ) : (
          <>
            <TicketSelector value={tickets} max={max} onChange={setQuantity} disabled={booking} />
            <p className="mt-2 text-xs text-muted">
              Up to {MAX_TICKETS_PER_BOOKING} tickets per booking
            </p>
            <div className="mt-5 flex items-center justify-between text-sm">
              <span className="text-muted">Total</span>
              <span className="text-lg font-semibold">
                {formatMoney(multiplyMoney(event.ticketPrice, tickets))}
              </span>
            </div>
            <Button size="lg" className="mt-4 w-full" loading={booking} onClick={book}>
              Book {tickets} {tickets === 1 ? 'ticket' : 'tickets'}
            </Button>
          </>
        )}

        {/* Always rendered: a live region must exist before its content changes. */}
        <div role="status">
          {confirmation && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-success-soft p-3 text-sm text-success">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                {confirmation}{' '}
                <Link to="/bookings" className="font-medium underline">
                  View my bookings
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

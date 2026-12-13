import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { Booking } from '../../types/api.ts';
import { isCancellable } from '../../utils/bookings.ts';
import { CATEGORY_LABELS } from '../../utils/categories.ts';
import { formatEventDate, hasStarted } from '../../utils/formatDate.ts';
import { formatMoney } from '../../utils/formatMoney.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';

const bookedOnFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function statusOf(booking: Booking) {
  if (booking.status === 'CANCELLED') return { label: 'Cancelled', tone: 'danger' as const };
  if (hasStarted(booking.event.eventDate))
    return { label: 'Event ended', tone: 'neutral' as const };
  return { label: 'Confirmed', tone: 'success' as const };
}

export function BookingCard({
  booking,
  onCancel,
}: {
  booking: Booking;
  onCancel: (booking: Booking) => void;
}) {
  const titleId = useId();
  const status = statusOf(booking);
  const muted = status.tone !== 'success';

  return (
    <article
      aria-labelledby={titleId}
      data-booking-id={booking.id}
      tabIndex={-1}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 sm:flex-row sm:items-center"
    >
      <div className={muted ? 'min-w-0 flex-1 opacity-75' : 'min-w-0 flex-1'}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>{status.label}</Badge>
          <span className="text-xs text-muted">{CATEGORY_LABELS[booking.event.category]}</span>
        </div>
        <h3 id={titleId} className="mt-2 text-lg font-semibold">
          <Link to={`/events/${booking.eventId}`} className="hover:underline">
            {booking.event.name}
          </Link>
        </h3>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {formatEventDate(booking.event.eventDate)}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden="true" />
            {booking.event.venue}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-6 border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
        <div className="text-right">
          <p className="flex items-center justify-end gap-1.5 text-sm text-muted">
            <Ticket className="size-3.5" aria-hidden="true" />
            <span>{`${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`}</span>
          </p>
          <p className="text-lg font-semibold">{formatMoney(booking.totalPrice)}</p>
          <p className="text-xs text-muted">
            Booked {bookedOnFormatter.format(new Date(booking.bookedAt))}
          </p>
        </div>
        {isCancellable(booking) && (
          <Button variant="secondary" size="sm" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        )}
      </div>
    </article>
  );
}

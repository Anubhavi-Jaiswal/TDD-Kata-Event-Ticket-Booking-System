import { Clock, MapPin } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { Event } from '../../types/api.ts';
import { CATEGORY_LABELS } from '../../utils/categories.ts';
import { cx } from '../../utils/cx.ts';
import { dateStub, formatTime } from '../../utils/formatDate.ts';
import { formatPrice } from '../../utils/formatMoney.ts';
import { seatStatus } from '../../utils/seats.ts';
import { Badge } from '../ui/Badge.tsx';

const barTone = { danger: 'bg-danger', warning: 'bg-warning', success: 'bg-success' } as const;

export function EventCard({ event }: { event: Event }) {
  const titleId = useId();
  const stub = dateStub(event.eventDate);
  const seats = seatStatus(event.availableSeats, event.totalSeats);
  const soldPercent = Math.round(
    ((event.totalSeats - event.availableSeats) / Math.max(event.totalSeats, 1)) * 100,
  );

  return (
    <article
      aria-labelledby={titleId}
      className="group relative flex overflow-hidden rounded-2xl border border-line bg-card transition hover:-translate-y-0.5 hover:shadow-lift focus-within:shadow-lift"
    >
      {/* Ticket stub: the date, separated by a perforated edge. */}
      <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r border-dashed border-line bg-subtle py-4 text-center">
        <span className="text-xs font-semibold tracking-wider text-accent uppercase">
          {stub.month}
        </span>
        <span className="font-display text-3xl leading-none font-semibold">{stub.day}</span>
        <span className="mt-1 text-xs text-muted">{stub.weekday}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="accent">{CATEGORY_LABELS[event.category]}</Badge>
          <span className="text-sm font-semibold">{formatPrice(event.ticketPrice)}</span>
        </div>

        <h3 id={titleId} className="mt-2 text-lg leading-snug font-semibold">
          {/* The link's ::after covers the card, so the whole card is clickable. */}
          <Link
            to={`/events/${event.id}`}
            className="rounded after:absolute after:inset-0 focus-visible:outline-none"
          >
            {event.name}
          </Link>
        </h3>

        <div className="mt-1 space-y-0.5 text-sm text-muted">
          <p className="flex items-center gap-1.5 truncate">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="size-3.5 shrink-0" aria-hidden="true" />
            {formatTime(event.eventDate)}
          </p>
        </div>

        <div className="mt-auto pt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
            <div
              className={cx('h-full rounded-full', barTone[seats.tone])}
              style={{ width: `${seats.tone === 'danger' ? 100 : soldPercent}%` }}
            />
          </div>
          <p
            className={cx(
              'mt-1.5 text-xs font-medium',
              seats.tone === 'danger'
                ? 'text-danger'
                : seats.tone === 'warning'
                  ? 'text-warning'
                  : 'text-muted',
            )}
          >
            {seats.label}
          </p>
        </div>
      </div>
    </article>
  );
}

export function EventCardSkeleton() {
  return (
    <div
      className="flex h-44 animate-pulse overflow-hidden rounded-2xl border border-line bg-card"
      aria-hidden="true"
    >
      <div className="w-20 bg-subtle" />
      <div className="flex-1 space-y-3 p-4">
        <div className="h-4 w-20 rounded bg-subtle" />
        <div className="h-5 w-3/4 rounded bg-subtle" />
        <div className="h-4 w-1/2 rounded bg-subtle" />
      </div>
    </div>
  );
}

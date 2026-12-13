import { ArrowLeft, CalendarDays, MapPin, SearchX, TriangleAlert } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { BookingPanel } from '../components/events/BookingPanel.tsx';
import { Badge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useEvent } from '../hooks/useEvent.ts';
import { CATEGORY_LABELS } from '../utils/categories.ts';
import { formatEventDate } from '../utils/formatDate.ts';

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const state = useEvent(id);
  useDocumentTitle(
    state.status === 'success'
      ? state.event.name
      : state.status === 'error' && state.error.status === 404
        ? 'Event not found'
        : 'Event details',
  );

  if (state.status === 'loading') {
    return (
      <div className="grid place-items-center py-24 text-muted">
        <Spinner label="Loading event" />
      </div>
    );
  }

  if (state.status === 'error') {
    return state.error.status === 404 ? (
      <EmptyState
        icon={<SearchX className="size-10" aria-hidden="true" />}
        title="Event not found"
        description="It may have been removed, or the link is wrong."
        action={
          <Link to="/" className="font-medium text-accent hover:underline">
            Browse events
          </Link>
        }
      />
    ) : (
      <EmptyState
        icon={<TriangleAlert className="size-10" aria-hidden="true" />}
        title="Couldn’t load this event"
        description={state.error.message}
        action={<Button onClick={() => void state.refresh()}>Try again</Button>}
      />
    );
  }

  const { event } = state;
  return (
    <>
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to events
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <Badge tone="accent">{CATEGORY_LABELS[event.category]}</Badge>
          <h1 className="mt-3 text-4xl leading-tight font-semibold sm:text-5xl">{event.name}</h1>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            {/* dt/dd must be direct children of the div inside <dl>, so icons live in the dt. */}
            <div className="rounded-2xl border border-line bg-card p-4">
              <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
                <CalendarDays className="size-4 text-accent" aria-hidden="true" />
                When
              </dt>
              <dd className="mt-1 font-medium">{formatEventDate(event.eventDate)}</dd>
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
                <MapPin className="size-4 text-accent" aria-hidden="true" />
                Where
              </dt>
              <dd className="mt-1 font-medium">{event.venue}</dd>
            </div>
          </dl>

          <h2 className="mt-10 text-2xl font-semibold">About this event</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/85">
            {event.description}
          </p>
          <p className="mt-6 text-xs text-muted">Event code {event.eventCode}</p>
        </div>

        <div>
          <BookingPanel
            event={event}
            onBooked={state.replace}
            onRefused={() => void state.refresh()}
          />
        </div>
      </div>
    </>
  );
}

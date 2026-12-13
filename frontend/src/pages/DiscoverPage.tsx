import { CalendarX, SearchX, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { EventCard, EventCardSkeleton } from '../components/events/EventCard.tsx';
import { EventFiltersForm } from '../components/events/EventFilters.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Pagination } from '../components/ui/Pagination.tsx';
import { fieldClasses } from '../components/ui/TextField.tsx';
import { useEvents } from '../hooks/useEvents.ts';
import { cx } from '../utils/cx.ts';
import {
  EMPTY_FILTERS,
  hasFilters,
  parseEventQuery,
  SORT_OPTIONS,
  toSearchParams,
  type EventFilters,
  type EventQuery,
  type SortKey,
} from '../utils/eventQuery.ts';

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = parseEventQuery(searchParams);
  const events = useEvents(query);
  const filtered = hasFilters(query);

  const update = (changes: Partial<EventQuery>) =>
    // Same page, new results: keep the scroll position (paging scrolls to the results itself).
    setSearchParams(toSearchParams({ ...query, ...changes }), { preventScrollReset: true });
  const applyFilters = (filters: EventFilters) => update({ ...filters, page: 1 });
  const { sort: _sort, page: _page, ...appliedFilters } = query;

  function goToPage(page: number) {
    update({ page });
    document.getElementById('results')?.scrollIntoView?.({ behavior: 'smooth' });
  }

  return (
    <>
      <PageHeader
        title="Discover events"
        description="Concerts, theatre, sport and more — find something worth leaving the house for."
      />

      <EventFiltersForm initial={appliedFilters} onApply={applyFilters} />

      <section
        id="results"
        aria-labelledby="results-heading"
        className="mt-8 scroll-mt-30 sm:scroll-mt-21"
      >
        {/* Gives the h3 event cards a parent heading for screen-reader navigation. */}
        <h2 id="results-heading" className="sr-only">
          Events
        </h2>
        <div className="mb-4 flex items-center justify-between gap-4">
          <p className="text-sm text-muted" aria-live="polite">
            {events.status === 'success' &&
              `${events.page.meta.totalItems} ${events.page.meta.totalItems === 1 ? 'event' : 'events'}`}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-sm whitespace-nowrap text-muted">
              Sort by
            </label>
            <select
              id="sort"
              value={query.sort}
              onChange={(e) => update({ sort: e.target.value as SortKey, page: 1 })}
              className={cx(fieldClasses, 'h-9 w-auto border-line')}
            >
              {Object.entries(SORT_OPTIONS).map(([key, option]) => (
                <option key={key} value={key}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {events.status === 'loading' && (
          <div
            role="status"
            aria-label="Loading events"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <EventCardSkeleton key={i} />
            ))}
          </div>
        )}

        {events.status === 'error' && (
          <EmptyState
            icon={<TriangleAlert className="size-10" aria-hidden="true" />}
            title="Couldn’t load events"
            description={events.error}
            action={<Button onClick={events.reload}>Try again</Button>}
          />
        )}

        {events.status === 'success' &&
          events.page.items.length === 0 &&
          (filtered ? (
            <EmptyState
              icon={<SearchX className="size-10" aria-hidden="true" />}
              title="No events match your filters"
              description="Try a wider date range, a different category or fewer words."
              action={
                <Button
                  variant="secondary"
                  onClick={() =>
                    setSearchParams(
                      toSearchParams({ ...EMPTY_FILTERS, sort: query.sort, page: 1 }),
                      {
                        preventScrollReset: true,
                      },
                    )
                  }
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<CalendarX className="size-10" aria-hidden="true" />}
              title="No upcoming events yet"
              description="New events are added regularly. Check back soon."
            />
          ))}

        {events.status === 'success' && events.page.items.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.page.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <Pagination meta={events.page.meta} onPage={goToPage} />
          </>
        )}
      </section>
    </>
  );
}

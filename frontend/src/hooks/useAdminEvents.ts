import { useCallback, useEffect, useState } from 'react';
import { toApiError } from '../api/client.ts';
import { eventsApi } from '../api/events.ts';
import type { Event, Page } from '../types/api.ts';

export const ADMIN_PAGE_SIZE = 20;

type State =
  | { status: 'loading' }
  | { status: 'success'; page: Page<Event> }
  | { status: 'error'; error: string };

const fetchPage = (page: number) =>
  eventsApi.list({ page, limit: ADMIN_PAGE_SIZE, sortBy: 'eventDate', sortOrder: 'asc' });

/** Upcoming events for the admin table. reload() refetches without blanking the table. */
export function useAdminEvents() {
  const [pageNumber, setPageNumber] = useState(1);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    fetchPage(pageNumber).then(
      (page) => active && setState({ status: 'success', page }),
      (error: unknown) => active && setState({ status: 'error', error: toApiError(error).message }),
    );
    return () => {
      active = false;
    };
  }, [pageNumber]);

  const reload = useCallback(async () => {
    try {
      setState({ status: 'success', page: await fetchPage(pageNumber) });
    } catch (error) {
      setState((s) =>
        s.status === 'success' ? s : { status: 'error', error: toApiError(error).message },
      );
    }
  }, [pageNumber]);

  const replace = useCallback(
    (event: Event) =>
      setState((s) =>
        s.status === 'success'
          ? {
              status: 'success',
              page: { ...s.page, items: s.page.items.map((e) => (e.id === event.id ? event : e)) },
            }
          : s,
      ),
    [],
  );

  return { state, setPage: setPageNumber, reload, replace };
}

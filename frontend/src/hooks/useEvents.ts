import { useEffect, useState } from 'react';
import { toApiError } from '../api/client.ts';
import { eventsApi } from '../api/events.ts';
import type { Event, Page } from '../types/api.ts';
import { hasFilters, toApiParams, type EventQuery } from '../utils/eventQuery.ts';

type Result = { key: string; page: Page<Event> } | { key: string; error: string };

export type EventsState =
  | { status: 'loading' }
  | { status: 'success'; page: Page<Event> }
  | { status: 'error'; error: string };

/**
 * Fetches a page of upcoming events: GET /events when no filter is set, otherwise
 * GET /events/search. Each result is tagged with the request it answers, so a slow
 * response to an older query can never replace the current one.
 */
export function useEvents(query: EventQuery): EventsState & { reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = `${JSON.stringify(query)}#${attempt}`;

  useEffect(() => {
    let current = true;
    const params = toApiParams(query);
    const request = hasFilters(query) ? eventsApi.search(params) : eventsApi.list(params);
    request.then(
      (page) => current && setResult({ key, page }),
      (error: unknown) => current && setResult({ key, error: toApiError(error).message }),
    );
    return () => {
      current = false;
    };
    // `key` captures query and attempt; depending on it avoids refetching on re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = () => setAttempt((n) => n + 1);
  if (!result || result.key !== key) return { status: 'loading', reload };
  return 'page' in result
    ? { status: 'success', page: result.page, reload }
    : { status: 'error', error: result.error, reload };
}

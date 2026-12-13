import { useCallback, useEffect, useState } from 'react';
import { toApiError, type ApiError } from '../api/client.ts';
import { eventsApi } from '../api/events.ts';
import type { Event } from '../types/api.ts';

type Result = { id: string; event: Event } | { id: string; error: ApiError };

export type EventState =
  | { status: 'loading' }
  | { status: 'success'; event: Event }
  | { status: 'error'; error: ApiError };

/**
 * Loads one event. `refresh` re-fetches in the background, keeping the current event on
 * screen meanwhile; `replace` applies a known change locally (e.g. seats just booked).
 */
export function useEvent(id: string) {
  const [result, setResult] = useState<Result | null>(null);

  const refresh = useCallback(async () => {
    try {
      const event = await eventsApi.get(id);
      setResult({ id, event });
    } catch (error) {
      setResult((current) =>
        // A failed background refresh keeps the event we already have.
        current && current.id === id && 'event' in current
          ? current
          : { id, error: toApiError(error) },
      );
    }
  }, [id]);

  useEffect(() => {
    let current = true;
    eventsApi.get(id).then(
      (event) => current && setResult({ id, event }),
      (error: unknown) => current && setResult({ id, error: toApiError(error) }),
    );
    return () => {
      current = false;
    };
  }, [id]);

  const replace = useCallback((event: Event) => setResult({ id: event.id, event }), []);

  const state: EventState =
    !result || result.id !== id
      ? { status: 'loading' }
      : 'event' in result
        ? { status: 'success', event: result.event }
        : { status: 'error', error: result.error };
  return { ...state, refresh, replace };
}

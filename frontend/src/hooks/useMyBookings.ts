import { useCallback, useEffect, useState } from 'react';
import { bookingsApi } from '../api/bookings.ts';
import { toApiError } from '../api/client.ts';
import type { Booking } from '../types/api.ts';

export type BookingsState =
  | { status: 'loading' }
  | { status: 'success'; bookings: Booking[] }
  | { status: 'error'; error: string };

/** The current user's bookings. reload() keeps the list on screen while it refetches. */
export function useMyBookings() {
  const [state, setState] = useState<BookingsState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const bookings = await bookingsApi.mine();
      setState({ status: 'success', bookings });
    } catch (error) {
      setState((current) =>
        current.status === 'success'
          ? current
          : { status: 'error', error: toApiError(error).message },
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    bookingsApi.mine().then(
      (bookings) => active && setState({ status: 'success', bookings }),
      (error: unknown) => active && setState({ status: 'error', error: toApiError(error).message }),
    );
    return () => {
      active = false;
    };
  }, []);

  const replace = useCallback(
    (updated: Booking) =>
      setState((current) =>
        current.status === 'success'
          ? {
              status: 'success',
              bookings: current.bookings.map((b) => (b.id === updated.id ? updated : b)),
            }
          : current,
      ),
    [],
  );

  return { state, reload: load, replace };
}

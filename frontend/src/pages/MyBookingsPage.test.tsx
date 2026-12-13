import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { daysFromNow, makeBooking, makeUser } from '../test/fixtures.ts';
import { deferred, fail, ok } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';

function booking(id: string, name: string, overrides: Parameters<typeof makeBooking>[0] = {}) {
  const base = makeBooking({ id });
  return makeBooking({
    id,
    ...overrides,
    event: { ...base.event, name, eventDate: daysFromNow(10), ...overrides.event },
  });
}

const jazz = booking('b-jazz', 'Jazz Under the Stars', { tickets: 2, totalPrice: '2999.00' });
const cancelled = booking('b-hamlet', 'Hamlet', {
  status: 'CANCELLED',
  cancelledAt: '2026-12-02T10:00:00.000Z',
});
const past = booking('b-summit', 'Data Summit', {
  event: { ...makeBooking().event, name: 'Data Summit', eventDate: daysFromNow(-3) },
});

const section = (name: string) => within(screen.getByRole('region', { name }));
const item = (name: string) => screen.getByRole('article', { name });

function open(bookings = [jazz, cancelled, past]) {
  const result = renderRoute('/bookings', { as: makeUser() });
  result.api.on('GET /bookings/me', ok(bookings));
  return result;
}

describe('MyBookingsPage: list', () => {
  it('splits bookings into upcoming and past/cancelled, with their details', async () => {
    open();

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(
      section('Upcoming').getByRole('article', { name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
    expect(
      section('Past and cancelled').getByRole('article', { name: 'Hamlet' }),
    ).toBeInTheDocument();
    expect(
      section('Past and cancelled').getByRole('article', { name: 'Data Summit' }),
    ).toBeInTheDocument();

    const card = within(item('Jazz Under the Stars'));
    expect(card.getByText('2 tickets')).toBeInTheDocument();
    expect(card.getByText('₹2,999.00')).toBeInTheDocument();
    expect(card.getByText('Confirmed')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'Jazz Under the Stars' })).toHaveAttribute(
      'href',
      `/events/${jazz.eventId}`,
    );
    expect(within(item('Hamlet')).getByText('Cancelled')).toBeInTheDocument();
    expect(within(item('Data Summit')).getByText('Event ended')).toBeInTheDocument();
  });

  it('only offers cancelling confirmed bookings for events that have not started', async () => {
    open();
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });

    expect(
      within(item('Jazz Under the Stars')).getByRole('button', { name: 'Cancel booking' }),
    ).toBeInTheDocument();
    expect(
      within(item('Hamlet')).queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument();
    expect(
      within(item('Data Summit')).queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument();
  });

  it('shows an empty state that leads to events', async () => {
    open([]);

    expect(await screen.findByRole('heading', { name: 'No bookings yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  it('shows errors with a retry', async () => {
    const { api } = renderRoute('/bookings', { as: makeUser() });
    api.on('GET /bookings/me', fail(500, 'Internal server error'));

    expect(
      await screen.findByRole('heading', { name: 'Couldn’t load your bookings' }),
    ).toBeInTheDocument();
    api.on('GET /bookings/me', ok([jazz]));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('article', { name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
  });
});

describe('MyBookingsPage: cancelling', () => {
  async function startCancel() {
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    await userEvent.click(
      within(item('Jazz Under the Stars')).getByRole('button', { name: 'Cancel booking' }),
    );
    return screen.getByRole('dialog', { name: 'Cancel this booking?' });
  }

  it('asks for confirmation, and "Keep booking" changes nothing', async () => {
    const { api } = open();

    const dialog = await startCancel();
    expect(dialog).toHaveTextContent('Your 2 tickets for Jazz Under the Stars will be released.');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep booking' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.calls('POST /bookings/:id/cancel')).toHaveLength(0);
  });

  it('cancels after confirmation: busy, then marked cancelled and moved to past', async () => {
    const { api } = open();
    const reply = deferred<ReturnType<typeof ok>>();
    api.on('POST /bookings/:id/cancel', () => reply.promise);

    const dialog = await startCancel();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(within(dialog).getByRole('button', { name: /yes, cancel booking/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(api.calls('POST /bookings/:id/cancel')[0]!.path).toBe('/bookings/b-jazz/cancel');

    reply.resolve(ok({ ...jazz, status: 'CANCELLED', cancelledAt: new Date().toISOString() }));

    expect(await screen.findByRole('status')).toHaveTextContent('Booking cancelled');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      section('Past and cancelled').getByRole('article', { name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
    expect(within(item('Jazz Under the Stars')).getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('No upcoming bookings.')).toBeInTheDocument();
    // Its Cancel button is gone, so focus goes to the booking in its new place.
    await waitFor(() => expect(item('Jazz Under the Stars')).toHaveFocus());
  });

  it('shows the server’s reason when cancelling fails and reloads the list', async () => {
    const { api } = open();
    api.on('POST /bookings/:id/cancel', fail(409, 'Event has already started'));

    const dialog = await startCancel();
    api.on(
      'GET /bookings/me',
      ok([{ ...jazz, event: { ...jazz.event, eventDate: daysFromNow(-1) } }]),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event has already started');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      await within(item('Jazz Under the Stars')).findByText('Event ended'),
    ).toBeInTheDocument();
    expect(api.calls('GET /bookings/me')).toHaveLength(2);
  });
});

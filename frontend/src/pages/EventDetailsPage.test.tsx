import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { daysFromNow, makeBooking, makeEvent, makeUser } from '../test/fixtures.ts';
import { created, deferred, fail, ok } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';

const jazz = makeEvent({
  id: 'jazz-id',
  name: 'Jazz Under the Stars',
  venue: 'Riverside Amphitheatre',
  description: 'An evening of live jazz by the river.',
  category: 'MUSIC',
  ticketPrice: '1499.50',
  totalSeats: 200,
  availableSeats: 150,
});

const panel = () => within(screen.getByRole('region', { name: 'Book tickets' }));
const quantity = () => panel().getByRole('spinbutton', { name: 'Tickets' });

function openAs(event = jazz, user: Parameters<typeof renderRoute>[1] = { as: makeUser() }) {
  const result = renderRoute(`/events/${event.id}`, user);
  result.api.on('GET /events/:id', ok(event));
  return result;
}

describe('EventDetailsPage: details', () => {
  it('shows the event', async () => {
    openAs(jazz, {});

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Riverside Amphitheatre')).toBeInTheDocument();
    expect(screen.getByText('An evening of live jazz by the river.')).toBeInTheDocument();
    expect(screen.getByText('Music')).toBeInTheDocument();
    expect(panel().getByText('₹1,499.50')).toBeInTheDocument();
    expect(panel().getByText('150 seats left')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute('href', '/');
    // The title is set in an effect, just after the render above.
    await waitFor(() => expect(document.title).toBe('Jazz Under the Stars · Encore'));
  });

  it('shows a not-found page for an unknown event', async () => {
    const { api } = renderRoute('/events/missing');
    api.on('GET /events/:id', fail(404, 'Event not found'));

    expect(await screen.findByRole('heading', { name: 'Event not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  it('shows other errors with a retry', async () => {
    const { api } = renderRoute('/events/jazz-id');
    api.on('GET /events/:id', fail(500, 'Internal server error'));

    expect(
      await screen.findByRole('heading', { name: 'Couldn’t load this event' }),
    ).toBeInTheDocument();
    api.on('GET /events/:id', ok(jazz));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
  });

  it('asks anonymous visitors to log in, and brings them back afterwards', async () => {
    const { router } = openAs(jazz, {});
    await screen.findByRole('heading', { level: 1, name: 'Jazz Under the Stars' });

    await userEvent.click(panel().getByRole('link', { name: 'Log in to book' }));

    // The login page loads on demand, so the navigation completes asynchronously.
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.state).toEqual({ from: '/events/jazz-id' });
  });
});

describe('EventDetailsPage: choosing tickets', () => {
  it('starts at 1 and updates the total as the quantity changes', async () => {
    openAs();
    expect(await screen.findByRole('spinbutton', { name: 'Tickets' })).toHaveValue(1);

    await userEvent.click(panel().getByRole('button', { name: 'Add a ticket' }));
    await userEvent.click(panel().getByRole('button', { name: 'Add a ticket' }));

    expect(quantity()).toHaveValue(3);
    expect(panel().getByText('₹4,498.50')).toBeInTheDocument();
    expect(panel().getByRole('button', { name: 'Book 3 tickets' })).toBeEnabled();
  });

  it('cannot go below 1 or above 10 per booking', async () => {
    openAs();
    await screen.findByRole('spinbutton', { name: 'Tickets' });

    expect(panel().getByRole('button', { name: 'Remove a ticket' })).toBeDisabled();

    for (let i = 0; i < 12; i++) {
      const add = panel().getByRole('button', { name: 'Add a ticket' });
      if (add.hasAttribute('disabled')) break;
      await userEvent.click(add);
    }
    expect(quantity()).toHaveValue(10);
    expect(panel().getByRole('button', { name: 'Add a ticket' })).toBeDisabled();
    expect(panel().getByText('Up to 10 tickets per booking')).toBeInTheDocument();
  });

  it('cannot choose more tickets than seats left', async () => {
    openAs(makeEvent({ id: 'few', availableSeats: 2, totalSeats: 50 }));
    await screen.findByRole('spinbutton', { name: 'Tickets' });

    await userEvent.click(panel().getByRole('button', { name: 'Add a ticket' }));

    expect(quantity()).toHaveValue(2);
    expect(panel().getByRole('button', { name: 'Add a ticket' })).toBeDisabled();
  });

  it('accepts a typed quantity but keeps it within the limits', async () => {
    openAs();
    await screen.findByRole('spinbutton', { name: 'Tickets' });

    await userEvent.clear(quantity());
    await userEvent.type(quantity(), '25');
    await userEvent.tab();

    expect(quantity()).toHaveValue(10);
  });

  it('disables booking for a sold-out event', async () => {
    openAs(makeEvent({ id: 'gone', availableSeats: 0, totalSeats: 120 }));

    const button = await screen.findByRole('button', { name: 'Sold out' });
    expect(button).toBeDisabled();
    expect(panel().queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('disables booking for an event that has already started', async () => {
    openAs(makeEvent({ id: 'past', eventDate: daysFromNow(-1) }));

    expect(await screen.findByText('This event has already started.')).toBeInTheDocument();
    expect(panel().getByRole('button', { name: 'Booking closed' })).toBeDisabled();
  });
});

describe('EventDetailsPage: booking', () => {
  it('books: busy while waiting, then confirms, updates seats left and links to bookings', async () => {
    const { api } = openAs();
    const reply = deferred<ReturnType<typeof created>>();
    api.on('POST /events/:id/book', () => reply.promise);
    await screen.findByRole('spinbutton', { name: 'Tickets' });

    await userEvent.click(panel().getByRole('button', { name: 'Add a ticket' }));
    await userEvent.click(panel().getByRole('button', { name: 'Book 2 tickets' }));

    expect(panel().getByRole('button', { name: /book 2 tickets/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(api.calls('POST /events/:id/book')[0]).toMatchObject({
      path: '/events/jazz-id/book',
      body: { tickets: 2 },
    });

    reply.resolve(created(makeBooking({ tickets: 2, totalPrice: '2999.00' })));

    // The panel's own live region confirms it; no toast repeats it (on phones a toast
    // covered the "View my bookings" link).
    const confirmation = await panel().findByText(/Booked 2 tickets for Jazz Under the Stars/);
    expect(confirmation.closest('[role="status"]')).toBe(panel().getByRole('status'));
    expect(screen.queryByRole('button', { name: 'Dismiss notification' })).not.toBeInTheDocument();
    expect(panel().getByText('148 seats left')).toBeInTheDocument();
    expect(
      within(panel().getByRole('status')).getByRole('link', { name: 'View my bookings' }),
    ).toHaveAttribute('href', '/bookings');
    expect(quantity()).toHaveValue(1);
  });

  it('keeps the live region in the page before booking, so the confirmation is announced', async () => {
    openAs();
    await screen.findByRole('spinbutton', { name: 'Tickets' });

    expect(panel().getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows the server’s reason when booking fails and refreshes the event', async () => {
    const { api } = openAs();
    api.on('POST /events/:id/book', fail(409, 'Not enough seats available: 1 left'));
    await screen.findByRole('spinbutton', { name: 'Tickets' });
    api.on('GET /events/:id', ok({ ...jazz, availableSeats: 1 }));

    await userEvent.click(panel().getByRole('button', { name: 'Add a ticket' }));
    await userEvent.click(panel().getByRole('button', { name: 'Book 2 tickets' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not enough seats available: 1 left',
    );
    expect(await panel().findByText('Only 1 left')).toBeInTheDocument();
    expect(quantity()).toHaveValue(1);
    expect(api.calls('GET /events/:id')).toHaveLength(2);
  });
});

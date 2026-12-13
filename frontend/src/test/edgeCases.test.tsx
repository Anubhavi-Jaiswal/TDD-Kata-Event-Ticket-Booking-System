/**
 * Error paths and edge cases across pages that the feature tests don't reach.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toApiError } from '../api/client.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { render } from '@testing-library/react';
import { makeAdmin, makeBooking, makeEvent, makeUser, pageMeta } from './fixtures.ts';
import { created, deferred, fail, ok } from './mockApi.ts';
import { renderRoute } from './renderRoute.tsx';
import { tokenStorage } from '../utils/tokenStorage.ts';

const jazz = makeEvent({ id: 'jazz-id', name: 'Jazz Night', availableSeats: 50, totalSeats: 100 });
const bookingPanel = () => within(screen.getByRole('region', { name: 'Book tickets' }));

describe('event details: failure handling', () => {
  it('keeps showing the event if the refresh after a refused booking also fails', async () => {
    const { api } = renderRoute('/events/jazz-id', { as: makeUser() });
    api.on('GET /events/:id', ok(jazz));
    api.on('POST /events/:id/book', fail(409, 'Event has already started'));
    await screen.findByRole('heading', { level: 1, name: 'Jazz Night' });
    api.on('GET /events/:id', fail(500, 'Internal server error'));

    await userEvent.click(bookingPanel().getByRole('button', { name: 'Book 1 ticket' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event has already started');
    await waitFor(() => expect(api.calls('GET /events/:id')).toHaveLength(2));
    expect(screen.getByRole('heading', { level: 1, name: 'Jazz Night' })).toBeInTheDocument();
  });

  it('sends one booking for a double-click', async () => {
    const { api } = renderRoute('/events/jazz-id', { as: makeUser() });
    api.on('GET /events/:id', ok(jazz));
    const reply = deferred<ReturnType<typeof created>>();
    api.on('POST /events/:id/book', () => reply.promise);
    await screen.findByRole('heading', { level: 1, name: 'Jazz Night' });

    await userEvent.dblClick(bookingPanel().getByRole('button', { name: 'Book 1 ticket' }));
    reply.resolve(created(makeBooking({ tickets: 1 })));

    await screen.findByRole('status');
    expect(api.calls('POST /events/:id/book')).toHaveLength(1);
  });

  it('logs the user out gracefully when the session expires while booking', async () => {
    const { api } = renderRoute('/events/jazz-id', { as: makeUser() });
    api.on('GET /events/:id', ok(jazz));
    api.on('POST /events/:id/book', fail(401, 'Token expired'));
    await screen.findByRole('heading', { level: 1, name: 'Jazz Night' });

    await userEvent.click(bookingPanel().getByRole('button', { name: 'Book 1 ticket' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Token expired');
    expect(await bookingPanel().findByRole('link', { name: 'Log in to book' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('uses singular wording for one ticket', async () => {
    const { api } = renderRoute('/events/jazz-id', { as: makeUser() });
    api.on('GET /events/:id', ok(jazz));
    api.on('POST /events/:id/book', created(makeBooking({ tickets: 1 })));
    await screen.findByRole('heading', { level: 1, name: 'Jazz Night' });

    await userEvent.click(bookingPanel().getByRole('button', { name: 'Book 1 ticket' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Booked 1 ticket for Jazz Night');
  });
});

describe('my bookings: failure handling', () => {
  it('keeps the list if reloading after a failed cancel also fails', async () => {
    const booking = makeBooking({ id: 'b1', tickets: 1 });
    const { api } = renderRoute('/bookings', { as: makeUser() });
    api.on('GET /bookings/me', ok([booking]));
    api.on('POST /bookings/:id/cancel', fail(409, 'Booking is already cancelled'));
    await screen.findByRole('article', { name: booking.event.name });
    api.on('GET /bookings/me', fail(500, 'Internal server error'));

    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(`Your 1 ticket for ${booking.event.name}`);
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Booking is already cancelled');
    await waitFor(() => expect(api.calls('GET /bookings/me')).toHaveLength(2));
    expect(screen.getByRole('article', { name: booking.event.name })).toBeInTheDocument();
  });
});

describe('discover: reset and paging back', () => {
  it('Reset clears the filters and lists everything', async () => {
    const event = makeEvent({ name: 'Any Event' });
    const { api, router } = renderRoute('/?name=jazz&category=MUSIC');
    api.on('GET /events/search', ok([event], pageMeta()));
    api.on('GET /events', ok([event], pageMeta()));
    await screen.findByRole('article', { name: 'Any Event' });

    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));

    await waitFor(() => expect(api.calls('GET /events')).toHaveLength(1));
    expect(router.state.location.search).toBe('');
    expect(screen.getByLabelText('Search events')).toHaveValue('');
  });

  it('Previous goes back a page and drops page from the URL on page 1', async () => {
    const { api, router } = renderRoute('/?page=2');
    api.on('GET /events', (req) =>
      ok(
        [makeEvent({ name: `Page ${req.params.page}` })],
        pageMeta({
          page: req.params.page as number,
          totalPages: 2,
          hasPrevPage: req.params.page === 2,
          hasNextPage: req.params.page === 1,
        }),
      ),
    );
    await screen.findByRole('article', { name: 'Page 2' });

    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));

    expect(await screen.findByRole('article', { name: 'Page 1' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });
});

describe('admin: failure handling and paging', () => {
  it('shows a load error with a retry', async () => {
    const { api } = renderRoute('/admin', { as: makeAdmin() });
    api.on('GET /events', fail(503, 'Service unavailable'));

    expect(
      await screen.findByRole('heading', { name: 'Couldn’t load events' }),
    ).toBeInTheDocument();
    api.on('GET /events', ok([jazz], pageMeta()));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('row', { name: /Jazz Night/ })).toBeInTheDocument();
  });

  it('shows an add-seats refusal in the dialog and keeps it open', async () => {
    const { api } = renderRoute('/admin', { as: makeAdmin() });
    api.on('GET /events', ok([jazz], pageMeta()));
    api.on('POST /events/:id/add-seats', fail(409, 'Total seats cannot exceed 100000'));
    await screen.findByRole('row', { name: /Jazz Night/ });

    await userEvent.click(screen.getByRole('button', { name: 'Add seats to Jazz Night' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }));
    await userEvent.type(dialog.getByLabelText('Seats to add'), '5');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('Total seats cannot exceed 100000');
    expect(screen.getByRole('dialog', { name: 'Add seats' })).toBeInTheDocument();
  });

  it('pages through events', async () => {
    const { api } = renderRoute('/admin', { as: makeAdmin() });
    api.on('GET /events', (req) =>
      ok(
        [makeEvent({ name: `Admin page ${req.params.page}` })],
        pageMeta({
          page: req.params.page as number,
          totalPages: 2,
          hasNextPage: req.params.page === 1,
          hasPrevPage: req.params.page === 2,
        }),
      ),
    );
    await screen.findByRole('row', { name: /Admin page 1/ });

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByRole('row', { name: /Admin page 2/ })).toBeInTheDocument();
    expect(api.calls('GET /events')[1]!.params).toMatchObject({ page: 2, limit: 20 });
  });
});

describe('login redirect safety', () => {
  it.each(['//evil.example/phish', 'https://evil.example', 'javascript:alert(1)'])(
    'ignores a non-local return path (%s) and goes home',
    async (from) => {
      const { api, router } = renderRoute('/login', { state: { from } });
      api.on('POST /auth/login', ok({ user: makeUser(), token: 't' }));
      await userEvent.type(await screen.findByLabelText('Email'), 'alice@example.com');
      await userEvent.type(screen.getByLabelText('Password'), 'secret123');
      await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    },
  );
});

describe('misc', () => {
  it('useAuth explains itself outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Orphan() {
      useAuth();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow('useAuth must be used inside <AuthProvider>');
  });

  it('toApiError gives a generic message for non-HTTP errors', () => {
    expect(toApiError(new RangeError('boom'))).toMatchObject({
      status: 0,
      message: 'Something went wrong. Please try again.',
    });
  });
});

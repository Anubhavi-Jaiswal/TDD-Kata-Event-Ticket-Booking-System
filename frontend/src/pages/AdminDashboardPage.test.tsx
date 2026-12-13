import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeAdmin, makeEvent, pageMeta } from '../test/fixtures.ts';
import { created, deferred, fail, ok } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';

const jazz = makeEvent({
  id: 'jazz-id',
  eventCode: 'JAZZ-NIGHT-01',
  name: 'Jazz Under the Stars',
  venue: 'Riverside Amphitheatre',
  ticketPrice: '1499.00',
  totalSeats: 100,
  availableSeats: 80,
});
const hamlet = makeEvent({ id: 'hamlet-id', name: 'Hamlet', eventCode: 'HAMLET-PRT' });

const row = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) }));

function open(events = [jazz, hamlet]) {
  const result = renderRoute('/admin', { as: makeAdmin() });
  result.api.on('GET /events', ok(events, pageMeta({ totalItems: events.length })));
  return result;
}

/** datetime-local inputs are set directly: typing into them is not reliable in jsdom. */
function setDateTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function fillNewEvent() {
  const dialog = within(screen.getByRole('dialog', { name: 'New event' }));
  await userEvent.type(dialog.getByLabelText('Event code'), 'JAZZ-2030');
  await userEvent.type(dialog.getByLabelText('Name'), 'Jazz by the Bay');
  await userEvent.selectOptions(dialog.getByLabelText('Category'), 'MUSIC');
  await userEvent.type(dialog.getByLabelText('Venue'), 'Marine Drive');
  setDateTime('Date and time', '2030-06-15T19:30');
  await userEvent.type(dialog.getByLabelText('Ticket price (₹)'), '1499.50');
  await userEvent.type(dialog.getByLabelText('Total seats'), '200');
  await userEvent.type(dialog.getByLabelText('Description'), 'Live jazz on the waterfront.');
  return dialog;
}

describe('AdminDashboardPage: events table', () => {
  it('lists upcoming events with their code, price and seats', async () => {
    const { api } = open();

    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    expect(row('Jazz Under the Stars').getByText('JAZZ-NIGHT-01')).toBeInTheDocument();
    expect(row('Jazz Under the Stars').getByText('₹1,499.00')).toBeInTheDocument();
    expect(row('Jazz Under the Stars').getByText('80 / 100')).toBeInTheDocument();
    expect(api.calls('GET /events')[0]!.params).toMatchObject({
      sortBy: 'eventDate',
      sortOrder: 'asc',
      page: 1,
    });
  });

  it('has an empty state that still allows creating an event', async () => {
    open([]);

    expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New event' }).length).toBeGreaterThan(0);
  });
});

describe('AdminDashboardPage: creating events', () => {
  it('validates the form like the server does, before sending', async () => {
    const { api } = open();
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const dialog = within(screen.getByRole('dialog', { name: 'New event' }));

    await userEvent.type(dialog.getByLabelText('Event code'), 'ab');
    setDateTime('Date and time', '2020-01-01T10:00');
    await userEvent.type(dialog.getByLabelText('Ticket price (₹)'), '12.345');
    await userEvent.type(dialog.getByLabelText('Total seats'), '0');
    await userEvent.click(dialog.getByRole('button', { name: 'Create event' }));

    expect(await dialog.findByText('Use 3–20 letters, digits or hyphens')).toBeInTheDocument();
    expect(dialog.getByText('Name is required')).toBeInTheDocument();
    expect(dialog.getByText('Venue is required')).toBeInTheDocument();
    expect(dialog.getByText('Description is required')).toBeInTheDocument();
    expect(dialog.getByText('Event date must be in the future')).toBeInTheDocument();
    expect(dialog.getByText('Use a price like 499 or 499.50')).toBeInTheDocument();
    expect(dialog.getByText('Total seats must be at least 1')).toBeInTheDocument();
    expect(api.calls('POST /events')).toHaveLength(0);
  });

  it('creates an event, then closes the form, confirms and refreshes the table', async () => {
    const { api } = open();
    api.on('POST /events', created(makeEvent({ name: 'Jazz by the Bay' })));
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    await userEvent.click(screen.getByRole('button', { name: 'New event' }));

    const dialog = await fillNewEvent();
    await userEvent.click(dialog.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event created');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.calls('POST /events')[0]!.body).toEqual({
      eventCode: 'JAZZ-2030',
      name: 'Jazz by the Bay',
      venue: 'Marine Drive',
      category: 'MUSIC',
      description: 'Live jazz on the waterfront.',
      eventDate: '2030-06-15T14:00:00.000Z', // 19:30 in India
      ticketPrice: '1499.50',
      totalSeats: 200,
    });
    expect(api.calls('GET /events')).toHaveLength(2);
  });

  it('shows a duplicate event code on its field', async () => {
    const { api } = open();
    api.on('POST /events', fail(409, 'Event code already exists'));
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    await userEvent.click(screen.getByRole('button', { name: 'New event' }));

    const dialog = await fillNewEvent();
    await userEvent.click(dialog.getByRole('button', { name: 'Create event' }));

    expect(await dialog.findByText('Event code already exists')).toBeInTheDocument();
    expect(dialog.getByLabelText('Event code')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('dialog', { name: 'New event' })).toBeInTheDocument();
  });
});

describe('AdminDashboardPage: editing events', () => {
  it('opens the form filled in, without seat totals, and sends only what changed', async () => {
    const { api } = open();
    api.on('PUT /events/:id', (req) => ok({ ...jazz, ...(req.body as object) }));
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });

    await userEvent.click(
      row('Jazz Under the Stars').getByRole('button', { name: 'Edit Jazz Under the Stars' }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Edit event' }));
    expect(dialog.getByLabelText('Name')).toHaveValue('Jazz Under the Stars');
    expect(dialog.getByLabelText('Event code')).toHaveValue('JAZZ-NIGHT-01');
    expect(dialog.queryByLabelText('Total seats')).not.toBeInTheDocument();

    await userEvent.clear(dialog.getByLabelText('Name'));
    await userEvent.type(dialog.getByLabelText('Name'), 'Jazz Night');
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event updated');
    expect(api.calls('PUT /events/:id')[0]).toMatchObject({
      path: '/events/jazz-id',
      body: { name: 'Jazz Night' },
    });
    expect(await screen.findByRole('row', { name: /Jazz Night/ })).toBeInTheDocument();
  });

  it('does not send an update when nothing changed', async () => {
    const { api } = open();
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    await userEvent.click(
      row('Jazz Under the Stars').getByRole('button', { name: 'Edit Jazz Under the Stars' }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Edit event' }));

    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));

    expect(await dialog.findByText('No changes to save')).toBeInTheDocument();
    expect(api.calls('PUT /events/:id')).toHaveLength(0);
  });
});

describe('AdminDashboardPage: deleting events', () => {
  it('deletes after confirmation and refreshes the table', async () => {
    const { api } = open();
    const reply = deferred<ReturnType<typeof ok>>();
    api.on('DELETE /events/:id', () => reply.promise);
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });

    await userEvent.click(
      row('Jazz Under the Stars').getByRole('button', { name: 'Delete Jazz Under the Stars' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Delete this event?' });
    expect(dialog).toHaveTextContent('Jazz Under the Stars will be permanently deleted.');
    api.on('GET /events', ok([hamlet], pageMeta()));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete event' }));
    expect(api.calls('DELETE /events/:id')[0]!.path).toBe('/events/jazz-id');

    reply.resolve(ok({ id: 'jazz-id' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event deleted');
    expect(screen.queryByRole('row', { name: /Jazz Under the Stars/ })).not.toBeInTheDocument();
  });

  it('explains when the server refuses (event has bookings) and keeps the row', async () => {
    const { api } = open();
    api.on('DELETE /events/:id', fail(409, 'Cannot delete an event that has bookings'));
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });

    await userEvent.click(
      row('Jazz Under the Stars').getByRole('button', { name: 'Delete Jazz Under the Stars' }),
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete event' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot delete an event that has bookings',
    );
    expect(screen.getByRole('row', { name: /Jazz Under the Stars/ })).toBeInTheDocument();
  });
});

describe('AdminDashboardPage: adding seats', () => {
  async function openAddSeats() {
    await screen.findByRole('row', { name: /Jazz Under the Stars/ });
    await userEvent.click(
      row('Jazz Under the Stars').getByRole('button', {
        name: 'Add seats to Jazz Under the Stars',
      }),
    );
    return within(screen.getByRole('dialog', { name: 'Add seats' }));
  }

  it('adds seats and shows the new totals', async () => {
    const { api } = open();
    api.on('POST /events/:id/add-seats', ok({ ...jazz, totalSeats: 150, availableSeats: 130 }));

    const dialog = await openAddSeats();
    expect(dialog.getByText(/currently 80 of 100 seats available/i)).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Seats to add'), '50');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Added 50 seats to Jazz Under the Stars',
    );
    expect(api.calls('POST /events/:id/add-seats')[0]!.body).toEqual({ seats: 50 });
    expect(row('Jazz Under the Stars').getByText('130 / 150')).toBeInTheDocument();
  });

  it('requires a whole number of at least 1', async () => {
    const { api } = open();

    const dialog = await openAddSeats();
    await userEvent.type(dialog.getByLabelText('Seats to add'), '0');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await dialog.findByText('Add at least 1 seat')).toBeInTheDocument();
    expect(api.calls('POST /events/:id/add-seats')).toHaveLength(0);
  });
});

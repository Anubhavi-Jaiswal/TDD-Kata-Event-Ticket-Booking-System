import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeEvent, pageMeta } from '../test/fixtures.ts';
import { deferred, fail, ok, type RecordedRequest } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';

const jazz = makeEvent({
  id: 'jazz-id',
  name: 'Jazz Under the Stars',
  venue: 'Riverside Amphitheatre',
  ticketPrice: '1499.00',
  totalSeats: 200,
  availableSeats: 150,
});
const summit = makeEvent({ name: 'Data Summit', ticketPrice: '0.00' });
const hamlet = makeEvent({ name: 'Hamlet', availableSeats: 0, totalSeats: 120 });
const standup = makeEvent({ name: 'Stand-up Night', availableSeats: 3, totalSeats: 80 });

const DEFAULT_PARAMS = { page: 1, limit: 12, sortBy: 'eventDate', sortOrder: 'asc' };

const card = (name: string) => screen.getByRole('article', { name });

describe('DiscoverPage: listing', () => {
  it('loads the first page of upcoming events and shows them as cards linking to details', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([jazz, summit], pageMeta({ totalItems: 2 })));

    const jazzCard = await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(within(jazzCard).getByText('Riverside Amphitheatre')).toBeInTheDocument();
    expect(within(jazzCard).getByText('₹1,499.00')).toBeInTheDocument();
    expect(within(jazzCard).getByText('150 seats left')).toBeInTheDocument();
    expect(within(jazzCard).getByRole('link', { name: 'Jazz Under the Stars' })).toHaveAttribute(
      'href',
      '/events/jazz-id',
    );
    expect(api.calls('GET /events')[0]!.params).toEqual(DEFAULT_PARAMS);
  });

  it('labels free events, sold-out events and nearly sold-out events', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([summit, hamlet, standup], pageMeta({ totalItems: 3 })));

    await screen.findByRole('article', { name: 'Data Summit' });
    expect(within(card('Data Summit')).getByText('Free')).toBeInTheDocument();
    expect(within(card('Hamlet')).getByText('Sold out')).toBeInTheDocument();
    expect(within(card('Stand-up Night')).getByText('Only 3 left')).toBeInTheDocument();
  });

  it('shows a loading state while fetching', async () => {
    const { api } = renderRoute('/');
    const reply = deferred<ReturnType<typeof ok>>();
    api.on('GET /events', () => reply.promise);

    expect(await screen.findByRole('status', { name: 'Loading events' })).toBeInTheDocument();
    reply.resolve(ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(screen.queryByRole('status', { name: 'Loading events' })).not.toBeInTheDocument();
  });

  it('says so when there are no upcoming events', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([], pageMeta({ totalItems: 0, totalPages: 0 })));

    expect(
      await screen.findByRole('heading', { name: 'No upcoming events yet' }),
    ).toBeInTheDocument();
  });

  it('shows an error with a retry that reloads', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', fail(500, 'Internal server error'));

    expect(
      await screen.findByRole('heading', { name: 'Couldn’t load events' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Internal server error')).toBeInTheDocument();

    api.on('GET /events', ok([jazz], pageMeta()));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('article', { name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
  });

  it('ignores a slow earlier response that arrives after a newer one', async () => {
    const { api } = renderRoute('/');
    const slow = deferred<ReturnType<typeof ok>>();
    api.on('GET /events', () => slow.promise);
    api.on('GET /events/search', ok([summit], pageMeta()));
    await screen.findByRole('status', { name: 'Loading events' });

    await userEvent.type(screen.getByLabelText('Search events'), 'data');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('article', { name: 'Data Summit' });

    slow.resolve(ok([jazz], pageMeta()));
    await new Promise((r) => setTimeout(r, 20));

    expect(screen.queryByRole('article', { name: 'Jazz Under the Stars' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Data Summit' })).toBeInTheDocument();
  });
});

describe('DiscoverPage: filters', () => {
  function lastSearch(api: { calls: (r: string) => RecordedRequest[] }) {
    const calls = api.calls('GET /events/search');
    return calls[calls.length - 1]!;
  }

  it('searches with the filters that are set and puts them in the URL', async () => {
    const { api, router } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));
    api.on('GET /events/search', ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });

    await userEvent.type(screen.getByLabelText('Search events'), 'jazz');
    await userEvent.type(screen.getByLabelText('Venue'), 'river');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'MUSIC');
    await userEvent.type(screen.getByLabelText('Min price'), '100');
    await userEvent.type(screen.getByLabelText('Max price'), '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(lastSearch(api).params).toEqual({
      ...DEFAULT_PARAMS,
      name: 'jazz',
      venue: 'river',
      category: 'MUSIC',
      minPrice: '100',
      maxPrice: '2000',
    });
    expect(new URLSearchParams(router.state.location.search).get('name')).toBe('jazz');
  });

  it('turns a date range into local start-of-day and end-of-day instants', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([], pageMeta({ totalItems: 0 })));
    api.on('GET /events/search', ok([jazz], pageMeta()));
    await screen.findByRole('heading', { name: 'No upcoming events yet' });

    await userEvent.type(screen.getByLabelText('From'), '2027-03-01');
    await userEvent.type(screen.getByLabelText('To'), '2027-03-31');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    // Tests run in India (UTC+05:30): local midnight is 18:30 UTC the day before.
    expect(lastSearch(api).params).toMatchObject({
      startDate: '2027-02-28T18:30:00.000Z',
      endDate: '2027-03-31T18:29:59.999Z',
    });
  });

  it('applies filters from a shared link on load', async () => {
    const { api } = renderRoute('/?category=COMEDY&maxPrice=500');
    api.on('GET /events/search', ok([standup], pageMeta()));

    await screen.findByRole('article', { name: 'Stand-up Night' });
    expect(lastSearch(api).params).toEqual({
      ...DEFAULT_PARAMS,
      category: 'COMEDY',
      maxPrice: '500',
    });
    expect(screen.getByLabelText('Category')).toHaveValue('COMEDY');
    expect(screen.getByLabelText('Max price')).toHaveValue(500);
    expect(api.calls('GET /events')).toHaveLength(0);
  });

  it('checks price and date ranges before searching', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });

    await userEvent.type(screen.getByLabelText('Min price'), '500');
    await userEvent.type(screen.getByLabelText('Max price'), '100');
    await userEvent.type(screen.getByLabelText('From'), '2027-03-10');
    await userEvent.type(screen.getByLabelText('To'), '2027-03-01');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Max price must be at least the min price')).toBeInTheDocument();
    expect(screen.getByText('End date must be on or after the start date')).toBeInTheDocument();
    expect(api.calls('GET /events/search')).toHaveLength(0);
  });

  it('keeps keyboard focus in the search box after searching with Enter', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));
    api.on('GET /events/search', ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });

    await userEvent.type(screen.getByLabelText('Search events'), 'jazz{Enter}');

    await waitFor(() => expect(api.calls('GET /events/search')).toHaveLength(1));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(screen.getByLabelText('Search events')).toHaveFocus();
  });

  it('shows the filters from the URL again after going back', async () => {
    const { api, router } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));
    api.on('GET /events/search', ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    await userEvent.type(screen.getByLabelText('Search events'), 'jazz{Enter}');
    await waitFor(() => expect(router.state.location.search).toBe('?name=jazz'));

    await act(() => router.navigate(-1));

    await waitFor(() => expect(screen.getByLabelText('Search events')).toHaveValue(''));
  });

  it('offers to clear filters when nothing matches, and clearing lists everything again', async () => {
    const { api, router } = renderRoute('/?name=zzz');
    api.on('GET /events/search', ok([], pageMeta({ totalItems: 0, totalPages: 0 })));
    api.on('GET /events', ok([jazz], pageMeta()));

    expect(
      await screen.findByRole('heading', { name: 'No events match your filters' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(
      await screen.findByRole('article', { name: 'Jazz Under the Stars' }),
    ).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    expect(screen.getByLabelText('Search events')).toHaveValue('');
  });

  it('sorts immediately when the sort order changes', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Under the Stars' });

    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'Price: high to low');

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    const calls = api.calls('GET /events');
    expect(calls[calls.length - 1]!.params).toMatchObject({
      sortBy: 'ticketPrice',
      sortOrder: 'desc',
    });
  });
});

describe('DiscoverPage: pagination', () => {
  it('pages through results', async () => {
    const { api, router } = renderRoute('/');
    api.on('GET /events', (req) =>
      ok(
        [req.params.page === 2 ? summit : jazz],
        pageMeta({
          page: req.params.page as number,
          totalItems: 30,
          totalPages: 3,
          hasNextPage: true,
          hasPrevPage: req.params.page !== 1,
        }),
      ),
    );

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    const pager = screen.getByRole('navigation', { name: 'Pagination' });
    expect(within(pager).getByText('Page 1 of 3')).toBeInTheDocument();
    expect(within(pager).getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await userEvent.click(within(pager).getByRole('button', { name: 'Next page' }));

    expect(await screen.findByRole('article', { name: 'Data Summit' })).toBeInTheDocument();
    // The pager is re-rendered after loading, so look it up again.
    const newPager = screen.getByRole('navigation', { name: 'Pagination' });
    expect(within(newPager).getByText('Page 2 of 3')).toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get('page')).toBe('2');
  });

  it('hides pagination when everything fits on one page', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([jazz], pageMeta()));

    await screen.findByRole('article', { name: 'Jazz Under the Stars' });
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();
  });
});

import { fakeAdapter } from '../test/fakeAdapter.ts';
import { authApi } from './auth.ts';
import { bookingsApi } from './bookings.ts';
import { apiClient } from './client.ts';
import { eventsApi } from './events.ts';

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

function respond(data: unknown, meta?: unknown) {
  const fake = fakeAdapter({ status: 200, data: { success: true, message: 'ok', data, meta } });
  apiClient.defaults.adapter = fake.adapter;
  return fake.requests;
}

const meta = {
  page: 2,
  limit: 5,
  totalItems: 6,
  totalPages: 2,
  hasNextPage: false,
  hasPrevPage: true,
};

describe('authApi', () => {
  it('register posts the form and returns user and token', async () => {
    const requests = respond({ user: { id: 'u1' }, token: 't' });

    const result = await authApi.register({ name: 'A', email: 'a@b.co', password: 'secret123' });

    expect(requests[0]).toMatchObject({ method: 'post', url: '/auth/register' });
    expect(JSON.parse(requests[0]!.data)).toEqual({
      name: 'A',
      email: 'a@b.co',
      password: 'secret123',
    });
    expect(result).toEqual({ user: { id: 'u1' }, token: 't' });
  });

  it('login and me call their endpoints', async () => {
    let requests = respond({ user: { id: 'u1' }, token: 't' });
    await authApi.login({ email: 'a@b.co', password: 'secret123' });
    expect(requests[0]).toMatchObject({ method: 'post', url: '/auth/login' });

    requests = respond({ user: { id: 'u1' } });
    expect(await authApi.me()).toEqual({ id: 'u1' });
    expect(requests[0]).toMatchObject({ method: 'get', url: '/auth/me' });
  });
});

describe('eventsApi', () => {
  it('search sends only the filters that are set and returns items with meta', async () => {
    const requests = respond([{ id: 'e1' }], meta);

    const page = await eventsApi.search({
      name: 'jazz',
      venue: '',
      category: undefined,
      minPrice: '100',
      page: 2,
      limit: 5,
    });

    expect(requests[0]).toMatchObject({ method: 'get', url: '/events/search' });
    expect(requests[0]!.params).toEqual({ name: 'jazz', minPrice: '100', page: 2, limit: 5 });
    expect(page).toEqual({ items: [{ id: 'e1' }], meta });
  });

  it('list, get, create, update, remove, addSeats and book hit the right endpoints', async () => {
    const calls: Array<[() => Promise<unknown>, string, string]> = [
      [() => eventsApi.list({ page: 1 }), 'get', '/events'],
      [() => eventsApi.get('e1'), 'get', '/events/e1'],
      [() => eventsApi.create({ name: 'x' } as never), 'post', '/events'],
      [() => eventsApi.update('e1', { name: 'y' }), 'put', '/events/e1'],
      [() => eventsApi.remove('e1'), 'delete', '/events/e1'],
      [() => eventsApi.addSeats('e1', 5), 'post', '/events/e1/add-seats'],
      [() => eventsApi.book('e1', 2), 'post', '/events/e1/book'],
    ];

    for (const [call, method, url] of calls) {
      const requests = respond({ id: 'e1' }, meta);
      await call();
      expect(requests[0], url).toMatchObject({ method, url });
    }
  });

  it('book sends tickets as a JSON number', async () => {
    const requests = respond({ id: 'b1' });

    await eventsApi.book('e1', 3);

    expect(JSON.parse(requests[0]!.data)).toEqual({ tickets: 3 });
  });

  it('encodes ids in paths', async () => {
    const requests = respond({ id: 'x' });

    await eventsApi.get('a/b?c');

    expect(requests[0]!.url).toBe('/events/a%2Fb%3Fc');
  });
});

describe('bookingsApi', () => {
  it('mine and cancel call their endpoints', async () => {
    let requests = respond([{ id: 'b1' }]);
    expect(await bookingsApi.mine()).toEqual([{ id: 'b1' }]);
    expect(requests[0]).toMatchObject({ method: 'get', url: '/bookings/me' });

    requests = respond({ id: 'b1', status: 'CANCELLED' });
    expect(await bookingsApi.cancel('b1')).toEqual({ id: 'b1', status: 'CANCELLED' });
    expect(requests[0]).toMatchObject({ method: 'post', url: '/bookings/b1/cancel' });
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '../api/client.ts';
import { makeAdmin, makeUser } from '../test/fixtures.ts';
import { deferred, fail, ok } from '../test/mockApi.ts';
import { renderRoute, TEST_TOKEN } from '../test/renderRoute.tsx';
import { tokenStorage } from '../utils/tokenStorage.ts';

const banner = () => within(screen.getByRole('banner'));

describe('session', () => {
  it('starts logged out without asking the server when no token is stored', async () => {
    const { api } = renderRoute('/');

    expect(await banner().findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(api.calls('GET /auth/me')).toHaveLength(0);
  });

  it('restores the session from a stored token via GET /auth/me', async () => {
    const { api } = renderRoute('/', { as: makeUser({ name: 'Alice Doe' }) });

    expect(await banner().findByText('Alice Doe')).toBeInTheDocument();
    expect(banner().queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
    expect(api.calls('GET /auth/me')[0]!.headers.Authorization).toBe(`Bearer ${TEST_TOKEN}`);
  });

  it('drops a stored token the server rejects', async () => {
    tokenStorage.set('expired.token');
    const { api } = renderRoute('/');
    api.on('GET /auth/me', fail(401, 'Token expired'));

    expect(await banner().findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('keeps the token when the server is unreachable, so a reload can recover', async () => {
    tokenStorage.set('valid.token');
    const { api } = renderRoute('/');
    api.on('GET /auth/me', { status: 503, data: 'down' });

    expect(await banner().findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBe('valid.token');
  });

  it('logs out: clears the token and the user, and goes home', async () => {
    const { router } = renderRoute('/bookings', { as: makeUser() });
    await banner().findByText('Alice Doe');

    await userEvent.click(banner().getByRole('button', { name: 'Log out' }));

    expect(tokenStorage.get()).toBeNull();
    expect(banner().getByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('logs the UI out when the session expires while the app is in use', async () => {
    const { api } = renderRoute('/', { as: makeUser() });
    await banner().findByText('Alice Doe');
    api.on('GET /bookings/me', fail(401, 'Token expired'));

    await apiClient.get('/bookings/me').catch(() => {});

    expect(await banner().findByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });
});

describe('route guards', () => {
  it('sends anonymous visitors of a protected page to login, remembering where they were going', async () => {
    const { router } = renderRoute('/bookings');

    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/bookings' });
  });

  it('waits for the session check instead of redirecting a logged-in user too early', async () => {
    tokenStorage.set(TEST_TOKEN);
    const pending = deferred<ReturnType<typeof ok>>();
    const { api, router } = renderRoute('/bookings');
    api.on('GET /auth/me', () => pending.promise);

    expect(
      await screen.findByRole('status', { name: 'Checking your session' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/bookings');

    pending.resolve(ok({ user: makeUser() }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My bookings' }),
    ).toBeInTheDocument();
  });

  it('shows users a no-access page for admin pages instead of the dashboard', async () => {
    renderRoute('/admin', { as: makeUser() });

    expect(await screen.findByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Admin dashboard' })).not.toBeInTheDocument();
  });

  it('lets admins into the admin dashboard', async () => {
    renderRoute('/admin', { as: makeAdmin() });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Admin dashboard' }),
    ).toBeInTheDocument();
  });

  it('sends logged-in users away from the login page', async () => {
    const { router } = renderRoute('/login', { as: makeUser() });

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});

describe('header by role', () => {
  const nav = () => within(screen.getByRole('navigation', { name: 'Primary' }));

  it('anonymous: Discover only, with log in and sign up', async () => {
    renderRoute('/');
    await banner().findByRole('link', { name: 'Sign up' });

    expect(nav().getByRole('link', { name: 'Discover' })).toBeInTheDocument();
    expect(nav().queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument();
    expect(nav().queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('user: adds My bookings, no Admin', async () => {
    renderRoute('/', { as: makeUser() });
    await banner().findByText('Alice Doe');

    expect(nav().getByRole('link', { name: 'My bookings' })).toBeInTheDocument();
    expect(nav().queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('admin: adds Admin', async () => {
    renderRoute('/', { as: makeAdmin() });
    await banner().findByText('Ada Admin');

    expect(nav().getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });
});

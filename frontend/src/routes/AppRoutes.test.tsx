import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeAdmin, makeEvent, makeUser, pageMeta } from '../test/fixtures.ts';
import { ok } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';

// /events/:id is covered by EventDetailsPage.test.tsx (it needs the event from the API).
describe('routes', () => {
  it.each([
    ['/', 'Discover events'],
    ['/login', 'Welcome back'],
    ['/register', 'Create your account'],
    ['/bookings', 'My bookings'],
    ['/admin', 'Admin dashboard'],
  ])('%s shows the "%s" page', async (path, heading) => {
    // Guarded pages need an admin session; login/register must be visited logged out.
    const guarded = path === '/bookings' || path === '/admin';
    renderRoute(path, guarded ? { as: makeAdmin() } : {});
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('shows a not-found page with a way home for unknown URLs', async () => {
    const { router } = renderRoute('/no/such/page');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Browse events' }));
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('main layout', () => {
  it('has a brand link home, primary navigation and a main landmark', async () => {
    renderRoute('/bookings', { as: makeAdmin() });

    const banner = await screen.findByRole('banner');
    expect(within(banner).getByRole('link', { name: /encore/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('marks the current page in the navigation', async () => {
    renderRoute('/');

    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Discover' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('offers a skip link to the main content for keyboard users', async () => {
    renderRoute('/');

    await userEvent.tab();

    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('auth pages use the focused auth layout, without the main navigation', async () => {
    renderRoute('/login');

    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /encore/i })).toHaveAttribute('href', '/');
  });

  it('sets the document title per page', async () => {
    renderRoute('/bookings', { as: makeAdmin() });
    await screen.findByRole('heading', { level: 1, name: 'My bookings' });
    await waitFor(() => expect(document.title).toBe('My bookings · Encore'));
  });
});

describe('pages loaded on demand', () => {
  it('shows a loading indicator while the page’s code downloads on a first visit', async () => {
    renderRoute('/login');

    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Loading page' })).not.toBeInTheDocument();
  });
});

describe('page changes (focus and scroll)', () => {
  const event = makeEvent({ id: 'e1', name: 'Jazz Night' });

  it('moves focus to the main content and scrolls to the top on a new page', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { api } = renderRoute('/');
    api.on('GET /events', ok([event], pageMeta()));
    api.on('GET /events/:id', ok(event));
    await screen.findByRole('article', { name: 'Jazz Night' });
    scrollTo.mockClear();

    await userEvent.click(screen.getByRole('link', { name: /Jazz Night/ }));

    await screen.findByRole('heading', { level: 1, name: 'Jazz Night' });
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('leaves focus alone on the first page load', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok([event], pageMeta()));

    await screen.findByRole('article', { name: 'Jazz Night' });

    expect(document.body).toHaveFocus();
  });

  it('moves focus into the main layout after logging in from the auth layout', async () => {
    const { api } = renderRoute('/login');
    api.on('POST /auth/login', ok({ user: makeUser(), token: 't' }));
    api.on('GET /events', ok([event], pageMeta()));
    await userEvent.type(await screen.findByLabelText('Email'), 'alice@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await screen.findByRole('heading', { level: 1, name: 'Discover events' });
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });
});

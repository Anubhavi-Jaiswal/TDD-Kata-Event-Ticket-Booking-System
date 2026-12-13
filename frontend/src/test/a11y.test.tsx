/**
 * Automated accessibility checks (axe-core) on every page in its main states.
 * jsdom does no layout or painting, so colour contrast cannot be measured here; that rule
 * is disabled and contrast is checked in a real browser instead.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { daysFromNow, makeAdmin, makeBooking, makeEvent, makeUser, pageMeta } from './fixtures.ts';
import { ok } from './mockApi.ts';
import { renderRoute } from './renderRoute.tsx';

async function violations(root: Element = document.body) {
  const result = await axe.run(root, { rules: { 'color-contrast': { enabled: false } } });
  return result.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    nodes: v.nodes.map((n) => n.target.join(' ')),
  }));
}

const events = [
  makeEvent({ name: 'Jazz Night' }),
  makeEvent({ name: 'Sold Out Show', availableSeats: 0 }),
  makeEvent({ name: 'Free Talk', ticketPrice: '0.00' }),
];

describe('accessibility (axe)', () => {
  it('Discover, logged out', async () => {
    const { api } = renderRoute('/');
    api.on(
      'GET /events',
      ok(events, pageMeta({ totalItems: 30, totalPages: 3, hasNextPage: true })),
    );
    await screen.findByRole('article', { name: 'Jazz Night' });
    expect(await violations()).toEqual([]);
  });

  it('Discover with filter errors shown', async () => {
    const { api } = renderRoute('/');
    api.on('GET /events', ok(events, pageMeta()));
    await screen.findByRole('article', { name: 'Jazz Night' });
    await userEvent.type(screen.getByLabelText('Min price'), '500');
    await userEvent.type(screen.getByLabelText('Max price'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText('Max price must be at least the min price');
    expect(await violations()).toEqual([]);
  });

  it('Login with errors and Register', async () => {
    renderRoute('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Log in' }));
    await screen.findByText('Email is required');
    expect(await violations()).toEqual([]);
  });

  it('Register', async () => {
    renderRoute('/register');
    await screen.findByLabelText('Name');
    expect(await violations()).toEqual([]);
  });

  it('Event details, logged in, with the booking panel', async () => {
    const { api } = renderRoute('/events/e1', { as: makeUser() });
    api.on('GET /events/:id', ok(makeEvent({ id: 'e1', name: 'Jazz Night' })));
    await screen.findByRole('spinbutton', { name: 'Tickets' });
    expect(await violations()).toEqual([]);
  });

  it('My bookings with the cancel dialog open', async () => {
    const { api } = renderRoute('/bookings', { as: makeUser() });
    api.on(
      'GET /bookings/me',
      ok([
        makeBooking({ id: 'b1' }),
        makeBooking({ id: 'b2', status: 'CANCELLED', cancelledAt: daysFromNow(-1) }),
      ]),
    );
    await screen.findAllByRole('article');
    expect(await violations()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    expect(await violations(screen.getByRole('dialog'))).toEqual([]);
  });

  it('Admin dashboard and the event form with errors', async () => {
    const { api } = renderRoute('/admin', { as: makeAdmin() });
    api.on('GET /events', ok(events, pageMeta()));
    await screen.findByRole('row', { name: /Jazz Night/ });
    expect(await violations()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const dialog = screen.getByRole('dialog', { name: 'New event' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create event' }));
    await within(dialog).findByText('Name is required');
    expect(await violations(dialog)).toEqual([]);
  });

  it('Not found and admins-only pages', async () => {
    renderRoute('/nope');
    await screen.findByRole('heading', { name: 'Page not found' });
    expect(await violations()).toEqual([]);
  });

  it('Admins-only page', async () => {
    renderRoute('/admin', { as: makeUser() });
    await screen.findByRole('heading', { name: 'Admins only' });
    expect(await violations()).toEqual([]);
  });
});

/**
 * Real parallel HTTP requests against a real PostgreSQL database. These prove the
 * atomic conditional UPDATEs, not just the happy path: a naive read-check-write
 * implementation fails them (see the commit history for the mutation checks).
 */
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createBooking, createEvent, createUser } from '../setup/factories.js';

const app = createApp();

const book = (eventId: string, token: string, tickets: number) =>
  request(app).post(`/api/events/${eventId}/book`).set(bearer(token)).send({ tickets });

const cancel = (bookingId: string, token: string) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(bearer(token));

async function tokensForUsers(count: number) {
  const users = await Promise.all(Array.from({ length: count }, () => createUser()));
  return users.map((user) => tokenFor(user));
}

const countStatuses = (responses: request.Response[]) =>
  responses.reduce<Record<number, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

/** The invariant that must ALWAYS hold: available + confirmed tickets = total. */
async function expectSeatInvariant(eventId: string) {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const confirmed = await prisma.booking.aggregate({
    where: { eventId, status: 'CONFIRMED' },
    _sum: { tickets: true },
  });
  expect(event.availableSeats).toBeGreaterThanOrEqual(0);
  expect(event.availableSeats + (confirmed._sum.tickets ?? 0)).toBe(event.totalSeats);
  return { event, confirmedTickets: confirmed._sum.tickets ?? 0 };
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('concurrent bookings', () => {
  it('20 users racing for 5 seats: exactly 5 succeed, nobody is oversold', async () => {
    const event = await createEvent({ totalSeats: 5 });
    const tokens = await tokensForUsers(20);

    const responses = await Promise.all(tokens.map((token) => book(event.id, token, 1)));

    expect(countStatuses(responses)).toEqual({ 201: 5, 409: 15 });
    const { event: after } = await expectSeatInvariant(event.id);
    expect(after.availableSeats).toBe(0);
    expect(await prisma.booking.count()).toBe(5);
  });

  it('one user firing 20 identical requests for 2 tickets with 9 seats left', async () => {
    const event = await createEvent({ totalSeats: 9 });
    const [token] = await tokensForUsers(1);

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => book(event.id, token!, 2)),
    );

    expect(countStatuses(responses)).toEqual({ 201: 4, 409: 16 });
    const { event: after } = await expectSeatInvariant(event.id);
    expect(after.availableSeats).toBe(1);
  });

  it('mixed quantities never exceed capacity', async () => {
    const event = await createEvent({ totalSeats: 10 });
    const tokens = await tokensForUsers(8);
    const quantities = [3, 4, 2, 5, 1, 3, 4, 2];

    const responses = await Promise.all(tokens.map((t, i) => book(event.id, t, quantities[i]!)));

    const bookedTickets = responses
      .filter((r) => r.status === 201)
      .reduce((sum, r) => sum + r.body.data.tickets, 0);
    expect(bookedTickets).toBeLessThanOrEqual(10);
    const { confirmedTickets } = await expectSeatInvariant(event.id);
    expect(confirmedTickets).toBe(bookedTickets);
  });
});

describe('concurrent cancellations', () => {
  it('5 simultaneous cancels of one booking: exactly 1 succeeds, seats restored once', async () => {
    const owner = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 7 });
    const booking = await createBooking({ userId: owner.id, eventId: event.id, tickets: 3 });
    const token = tokenFor(owner);

    const responses = await Promise.all(Array.from({ length: 5 }, () => cancel(booking.id, token)));

    expect(countStatuses(responses)).toEqual({ 200: 1, 409: 4 });
    const after = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(after.availableSeats).toBe(10);
    await expectSeatInvariant(event.id);
  });

  it('10 simultaneous cancels with other bookings present: seats restored exactly once', async () => {
    // Other confirmed bookings leave headroom below totalSeats, so the CHECK constraint
    // could NOT catch a double restore here; only the conditional status flip prevents it.
    const owner = await createUser();
    const other = await createUser();
    const event = await createEvent({ totalSeats: 40, availableSeats: 17 });
    await createBooking({ userId: other.id, eventId: event.id, tickets: 20 });
    const booking = await createBooking({ userId: owner.id, eventId: event.id, tickets: 3 });
    const token = tokenFor(owner);

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => cancel(booking.id, token)),
    );

    expect(countStatuses(responses)).toEqual({ 200: 1, 409: 9 });
    const after = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(after.availableSeats).toBe(20);
    await expectSeatInvariant(event.id);
  });

  it('bookings and cancellations racing each other keep the seat invariant', async () => {
    const event = await createEvent({ totalSeats: 6 });
    const owners = await Promise.all(Array.from({ length: 6 }, () => createUser()));
    // Fill the event: 6 confirmed 1-ticket bookings, seats at 0.
    const existing = await Promise.all(
      owners.map((o) => createBooking({ userId: o.id, eventId: event.id, tickets: 1 })),
    );
    await prisma.event.update({ where: { id: event.id }, data: { availableSeats: 0 } });
    const newcomers = await tokensForUsers(10);

    await Promise.all([
      ...existing.map((b, i) => cancel(b.id, tokenFor(owners[i]!))),
      ...newcomers.map((t) => book(event.id, t, 1)),
    ]);

    await expectSeatInvariant(event.id);
  });
});

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createEvent, createUser, daysFromNow } from '../setup/factories.js';

const app = createApp();
let userId: string;
let userToken: string;

const book = (eventId: string, body: object, token = userToken) =>
  request(app).post(`/api/events/${eventId}/book`).set(bearer(token)).send(body);

const availableSeats = async (id: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id } })).availableSeats;

beforeEach(async () => {
  await resetDatabase();
  const user = await createUser();
  userId = user.id;
  userToken = tokenFor(user);
});
afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/book', () => {
  it('books tickets and returns the confirmed booking with event details', async () => {
    const event = await createEvent({ eventCode: 'GIG-1', ticketPrice: '19.99', totalSeats: 50 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Booking confirmed');
    expect(res.body.data).toEqual({
      id: expect.any(String),
      userId,
      eventId: event.id,
      tickets: 3,
      ticketPriceAtBooking: '19.99',
      totalPrice: '59.97',
      status: 'CONFIRMED',
      bookedAt: expect.any(String),
      cancelledAt: null,
      updatedAt: expect.any(String),
      event: {
        id: event.id,
        eventCode: 'GIG-1',
        name: event.name,
        venue: event.venue,
        category: event.category,
        eventDate: event.eventDate.toISOString(),
      },
    });
  });

  it('decreases available seats by the number of tickets', async () => {
    const event = await createEvent({ totalSeats: 50 });

    await book(event.id, { tickets: 4 });

    expect(await availableSeats(event.id)).toBe(46);
  });

  it('stores a booking record for the user', async () => {
    const event = await createEvent();

    const res = await book(event.id, { tickets: 2 });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored).toMatchObject({ userId, eventId: event.id, tickets: 2, status: 'CONFIRMED' });
  });

  it('calculates the total exactly (no floating-point error)', async () => {
    // 0.1 + 0.2 style trap: 3 x 0.10 is 0.30000000000000004 in JS floats.
    const event = await createEvent({ ticketPrice: '0.10' });

    const res = await book(event.id, { tickets: 3 });

    expect(res.body.data.totalPrice).toBe('0.30');
  });

  it('keeps the ticket price at booking time when the event price changes later', async () => {
    const event = await createEvent({ ticketPrice: '25.00' });
    const res = await book(event.id, { tickets: 2 });

    await prisma.event.update({ where: { id: event.id }, data: { ticketPrice: '99.00' } });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored.ticketPriceAtBooking.toFixed(2)).toBe('25.00');
    expect(stored.totalPrice.toFixed(2)).toBe('50.00');
  });

  it('allows booking exactly the remaining seats, leaving zero', async () => {
    const event = await createEvent({ totalSeats: 10, availableSeats: 3 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(await availableSeats(event.id)).toBe(0);
  });

  it.each([
    ['zero', 0],
    ['negative', -1],
    ['decimal', 1.5],
    ['numeric string', '2'],
    ['null', null],
    ['more than 10 per booking', 11],
  ])('rejects a %s ticket quantity with 400 and leaves seats unchanged', async (_case, tickets) => {
    const event = await createEvent({ totalSeats: 50 });

    const res = await book(event.id, { tickets });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'tickets', message: expect.any(String) });
    expect(await availableSeats(event.id)).toBe(50);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects a missing ticket quantity with 400', async () => {
    const event = await createEvent();

    const res = await book(event.id, {});

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'tickets', message: expect.any(String) });
  });

  it('rejects requests exceeding available seats with 409 and changes nothing', async () => {
    const event = await createEvent({ totalSeats: 10, availableSeats: 2 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      message: 'Not enough seats available: 2 left',
      errors: [],
    });
    expect(await availableSeats(event.id)).toBe(2);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking a sold-out event', async () => {
    const event = await createEvent({ totalSeats: 10, availableSeats: 0 });

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Not enough seats available: 0 left');
  });

  it('rejects booking a past event with 409 and changes nothing', async () => {
    const event = await createEvent({ eventDate: daysFromNow(-1), totalSeats: 10 });

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Event has already started');
    expect(await availableSeats(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking an event that started a moment ago', async () => {
    const event = await createEvent({ eventDate: new Date(Date.now() - 1000) });

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Event has already started');
  });

  it('returns 404 for an unknown event and 400 for a malformed id', async () => {
    const unknown = await book('2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10', { tickets: 1 });
    const malformed = await book('abc', { tickets: 1 });

    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe('Event not found');
    expect(malformed.status).toBe(400);
  });

  it('requires authentication', async () => {
    const event = await createEvent({ totalSeats: 10 });

    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(await availableSeats(event.id)).toBe(10);
  });
});

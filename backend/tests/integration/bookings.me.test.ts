import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createBooking, createEvent, createUser, daysFromNow } from '../setup/factories.js';

const app = createApp();
const myBookings = (token: string) => request(app).get('/api/bookings/me').set(bearer(token));

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('GET /api/bookings/me', () => {
  it("returns only the logged-in user's bookings, newest first, with event details", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const concert = await createEvent({ eventCode: 'CONCERT', ticketPrice: '12.50' });
    const play = await createEvent({ eventCode: 'PLAY' });

    const older = await createBooking({
      userId: alice.id,
      eventId: concert.id,
      tickets: 2,
      bookedAt: daysFromNow(-2),
    });
    const newer = await createBooking({
      userId: alice.id,
      eventId: play.id,
      bookedAt: daysFromNow(-1),
    });
    await createBooking({ userId: bob.id, eventId: concert.id });

    const res = await myBookings(tokenFor(alice));

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Bookings retrieved');
    expect(res.body.data.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
    expect(res.body.data[1]).toMatchObject({
      tickets: 2,
      status: 'CONFIRMED',
      ticketPriceAtBooking: '12.50',
      totalPrice: '25.00',
      event: { id: concert.id, eventCode: 'CONCERT', name: concert.name, venue: concert.venue },
    });
  });

  it('includes cancelled bookings with their status (full history)', async () => {
    const user = await createUser();
    const event = await createEvent();
    await createBooking({ userId: user.id, eventId: event.id, status: 'CANCELLED' });

    const res = await myBookings(tokenFor(user));

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('CANCELLED');
  });

  it('includes bookings for events that have already happened', async () => {
    const user = await createUser();
    const past = await createEvent({ eventDate: daysFromNow(-10) });
    await createBooking({ userId: user.id, eventId: past.id });

    const res = await myBookings(tokenFor(user));

    expect(res.body.data).toHaveLength(1);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const user = await createUser();

    const res = await myBookings(tokenFor(user));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
  });
});

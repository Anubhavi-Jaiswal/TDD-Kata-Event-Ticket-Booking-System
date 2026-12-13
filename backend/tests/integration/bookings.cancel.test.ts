import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createBooking, createEvent, createUser, daysFromNow } from '../setup/factories.js';

const app = createApp();

const cancel = (bookingId: string, token: string) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(bearer(token));

/** An event with 10 seats and one 3-ticket booking: 7 seats left. */
async function bookedScenario(eventOverrides = {}) {
  const owner = await createUser();
  const event = await createEvent({ totalSeats: 10, availableSeats: 7, ...eventOverrides });
  const booking = await createBooking({ userId: owner.id, eventId: event.id, tickets: 3 });
  return { owner, ownerToken: tokenFor(owner), event, booking };
}

const state = async (bookingId: string, eventId: string) => ({
  status: (await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status,
  availableSeats: (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
});

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels the booking and restores its seats', async () => {
    const { ownerToken, event, booking } = await bookedScenario();

    const res = await cancel(booking.id, ownerToken);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Booking cancelled');
    expect(res.body.data).toMatchObject({
      id: booking.id,
      status: 'CANCELLED',
      cancelledAt: expect.any(String),
      tickets: 3,
      totalPrice: booking.totalPrice.toFixed(2),
      event: { id: event.id },
    });
    expect(await state(booking.id, event.id)).toEqual({ status: 'CANCELLED', availableSeats: 10 });
  });

  it('makes the restored seats bookable again', async () => {
    const { ownerToken, event, booking } = await bookedScenario({
      availableSeats: 0,
      totalSeats: 3,
    });
    await cancel(booking.id, ownerToken);

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(bearer(tokenFor(await createUser())))
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
  });

  it("rejects cancelling another user's booking with 403 and changes nothing", async () => {
    const { event, booking } = await bookedScenario();
    const stranger = await createUser();

    const res = await cancel(booking.id, tokenFor(stranger));

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      message: 'You can only cancel your own bookings',
      errors: [],
    });
    expect(await state(booking.id, event.id)).toEqual({ status: 'CONFIRMED', availableSeats: 7 });
  });

  it("does not let an admin cancel someone else's booking either", async () => {
    const { event, booking } = await bookedScenario();
    const admin = await createUser({ role: 'ADMIN' });

    const res = await cancel(booking.id, tokenFor(admin));

    expect(res.status).toBe(403);
    expect(await state(booking.id, event.id)).toEqual({ status: 'CONFIRMED', availableSeats: 7 });
  });

  it('rejects a second cancellation with 409 and restores seats only once', async () => {
    const { ownerToken, event, booking } = await bookedScenario();
    await cancel(booking.id, ownerToken);

    const res = await cancel(booking.id, ownerToken);

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Booking is already cancelled');
    expect(await state(booking.id, event.id)).toEqual({ status: 'CANCELLED', availableSeats: 10 });
  });

  it('rejects cancellation after the event has started, with 409 and no change', async () => {
    const owner = await createUser();
    const event = await createEvent({
      eventDate: daysFromNow(-1),
      totalSeats: 10,
      availableSeats: 7,
    });
    const booking = await createBooking({ userId: owner.id, eventId: event.id, tickets: 3 });

    const res = await cancel(booking.id, tokenFor(owner));

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Event has already started');
    expect(await state(booking.id, event.id)).toEqual({ status: 'CONFIRMED', availableSeats: 7 });
  });

  it('returns 404 for an unknown booking and 400 for a malformed id', async () => {
    const token = tokenFor(await createUser());

    const unknown = await cancel('2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10', token);
    const malformed = await cancel('nope', token);

    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe('Booking not found');
    expect(malformed.status).toBe(400);
  });

  it('requires authentication', async () => {
    const { event, booking } = await bookedScenario();

    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`);

    expect(res.status).toBe(401);
    expect(await state(booking.id, event.id)).toEqual({ status: 'CONFIRMED', availableSeats: 7 });
  });
});

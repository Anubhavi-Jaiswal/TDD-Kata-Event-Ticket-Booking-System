import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createBooking, createEvent, createUser } from '../setup/factories.js';

const app = createApp();
let adminToken: string;
let userToken: string;
let userId: string;

const remove = (id: string, token = adminToken) =>
  request(app).delete(`/api/events/${id}`).set(bearer(token));

beforeEach(async () => {
  await resetDatabase();
  adminToken = tokenFor(await createUser({ role: 'ADMIN' }));
  const user = await createUser();
  userId = user.id;
  userToken = tokenFor(user);
});
afterAll(() => prisma.$disconnect());

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event that has no bookings', async () => {
    const event = await createEvent();

    const res = await remove(event.id);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: 'Event deleted', data: { id: event.id } });
    expect(await prisma.event.count()).toBe(0);
  });

  it('then returns 404 for the deleted event', async () => {
    const event = await createEvent();
    await remove(event.id);

    const res = await request(app).get(`/api/events/${event.id}`);

    expect(res.status).toBe(404);
  });

  it('refuses with 409 when the event has a confirmed booking, and keeps it', async () => {
    const event = await createEvent();
    await createBooking({ userId, eventId: event.id });

    const res = await remove(event.id);

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      message: 'Cannot delete an event that has bookings',
      errors: [],
    });
    expect(await prisma.event.count()).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });

  it('also refuses when the only bookings are cancelled (booking history is kept)', async () => {
    const event = await createEvent();
    await createBooking({ userId, eventId: event.id, status: 'CANCELLED' });

    const res = await remove(event.id);

    expect(res.status).toBe(409);
    expect(await prisma.event.count()).toBe(1);
  });

  it('returns 404 for an unknown event and 400 for a malformed id', async () => {
    const unknown = await remove('2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10');
    const malformed = await remove('123');

    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe('Event not found');
    expect(malformed.status).toBe(400);
  });

  it('rejects a normal user with 403 and an anonymous request with 401', async () => {
    const event = await createEvent();

    const asUser = await remove(event.id, userToken);
    const anonymous = await request(app).delete(`/api/events/${event.id}`);

    expect(asUser.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect(await prisma.event.count()).toBe(1);
  });
});

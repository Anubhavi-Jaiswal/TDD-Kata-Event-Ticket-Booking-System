import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createEvent, createUser } from '../setup/factories.js';

const app = createApp();
let adminToken: string;
let userToken: string;

const addSeats = (id: string, body: object, token = adminToken) =>
  request(app).post(`/api/events/${id}/add-seats`).set(bearer(token)).send(body);

const seatsOf = async (id: string) => {
  const { totalSeats, availableSeats } = await prisma.event.findUniqueOrThrow({ where: { id } });
  return { totalSeats, availableSeats };
};

beforeEach(async () => {
  await resetDatabase();
  adminToken = tokenFor(await createUser({ role: 'ADMIN' }));
  userToken = tokenFor(await createUser());
});
afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/add-seats', () => {
  it('increases both total and available seats', async () => {
    const event = await createEvent({ totalSeats: 100 });

    const res = await addSeats(event.id, { seats: 25 });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Seats added');
    expect(res.body.data).toMatchObject({ id: event.id, totalSeats: 125, availableSeats: 125 });
  });

  it('adds on top of existing bookings (sold-out event becomes bookable)', async () => {
    const event = await createEvent({ totalSeats: 10, availableSeats: 0 });

    const res = await addSeats(event.id, { seats: 5 });

    expect(res.status).toBe(200);
    expect(await seatsOf(event.id)).toEqual({ totalSeats: 15, availableSeats: 5 });
  });

  it('applies concurrent additions exactly once each (atomic increment)', async () => {
    const event = await createEvent({ totalSeats: 10 });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => addSeats(event.id, { seats: 2 })),
    );

    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await seatsOf(event.id)).toEqual({ totalSeats: 20, availableSeats: 20 });
  });

  it.each([
    ['zero', { seats: 0 }],
    ['negative', { seats: -5 }],
    ['decimal', { seats: 2.5 }],
    ['numeric string', { seats: '3' }],
    ['missing', {}],
    ['too large', { seats: 100_001 }],
  ])('rejects a %s seat count with 400 and changes nothing', async (_case, body) => {
    const event = await createEvent({ totalSeats: 10 });

    const res = await addSeats(event.id, body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'seats', message: expect.any(String) });
    expect(await seatsOf(event.id)).toEqual({ totalSeats: 10, availableSeats: 10 });
  });

  it('refuses to push total capacity above the maximum (409) and changes nothing', async () => {
    const event = await createEvent({ totalSeats: 99_990 });

    const res = await addSeats(event.id, { seats: 11 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Total seats cannot exceed 100000');
    expect(await seatsOf(event.id)).toEqual({ totalSeats: 99_990, availableSeats: 99_990 });
  });

  it('returns 404 for an unknown event', async () => {
    const res = await addSeats('2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10', { seats: 1 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Event not found');
  });

  it('rejects a normal user with 403 and an anonymous request with 401', async () => {
    const event = await createEvent({ totalSeats: 10 });

    const asUser = await addSeats(event.id, { seats: 5 }, userToken);
    const anonymous = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 5 });

    expect(asUser.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect(await seatsOf(event.id)).toEqual({ totalSeats: 10, availableSeats: 10 });
  });
});

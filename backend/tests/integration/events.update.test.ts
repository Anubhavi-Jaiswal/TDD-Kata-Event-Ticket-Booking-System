import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createEvent, createUser, daysFromNow } from '../setup/factories.js';

const app = createApp();
let adminToken: string;
let userToken: string;

const update = (id: string, body: object, token = adminToken) =>
  request(app).put(`/api/events/${id}`).set(bearer(token)).send(body);

beforeEach(async () => {
  await resetDatabase();
  adminToken = tokenFor(await createUser({ role: 'ADMIN' }));
  userToken = tokenFor(await createUser());
});
afterAll(() => prisma.$disconnect());

describe('PUT /api/events/:id', () => {
  it('lets an admin update some fields and leaves the rest unchanged', async () => {
    const event = await createEvent({ eventCode: 'ORIG', name: 'Old name', ticketPrice: '20.00' });

    const res = await update(event.id, {
      name: 'New name',
      venue: 'New venue',
      ticketPrice: '35.5',
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Event updated');
    expect(res.body.data).toMatchObject({
      id: event.id,
      eventCode: 'ORIG',
      name: 'New name',
      venue: 'New venue',
      ticketPrice: '35.50',
      totalSeats: event.totalSeats,
      availableSeats: event.availableSeats,
      description: event.description,
    });
    expect(new Date(res.body.data.updatedAt).getTime()).toBeGreaterThan(event.updatedAt.getTime());
  });

  it('updates the date, category and description', async () => {
    const event = await createEvent();
    const newDate = daysFromNow(60).toISOString();

    const res = await update(event.id, {
      eventDate: newDate,
      category: 'THEATRE',
      description: 'Rescheduled',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ eventDate: newDate, category: 'THEATRE' });
  });

  it('allows an event to keep its own code', async () => {
    const event = await createEvent({ eventCode: 'SAME-1' });

    const res = await update(event.id, { eventCode: 'same-1', name: 'Renamed' });

    expect(res.status).toBe(200);
    expect(res.body.data.eventCode).toBe('SAME-1');
  });

  it("rejects changing the code to another event's code with 409", async () => {
    await createEvent({ eventCode: 'TAKEN' });
    const event = await createEvent({ eventCode: 'MINE' });

    const res = await update(event.id, { eventCode: 'taken' });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Event code already exists');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).eventCode).toBe(
      'MINE',
    );
  });

  it.each([
    ['ticketPrice', { ticketPrice: '-1' }],
    ['ticketPrice', { ticketPrice: '9.999' }],
    ['eventDate', { eventDate: daysFromNow(-1).toISOString() }],
    ['category', { category: 'KARAOKE' }],
    ['name', { name: '' }],
    ['eventCode', { eventCode: 'x' }],
  ])('validates every modified field: bad %s -> 400', async (field, body) => {
    const event = await createEvent();

    const res = await update(event.id, body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
  });

  it.each([['totalSeats'], ['availableSeats']])(
    'refuses to change %s through PUT (capacity changes use add-seats)',
    async (field) => {
      const event = await createEvent({ totalSeats: 50 });

      const res = await update(event.id, { [field]: 10 });

      expect(res.status).toBe(400);
      expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
      expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).totalSeats).toBe(
        50,
      );
    },
  );

  it('rejects an empty update with 400', async () => {
    const event = await createEvent();

    const res = await update(event.id, {});

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({
      field: 'body',
      message: 'Provide at least one field to update',
    });
  });

  it('returns 404 for an unknown event', async () => {
    const res = await update('2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10', { name: 'x' });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Event not found');
  });

  it('returns 400 for a malformed id', async () => {
    const res = await update('nope', { name: 'x' });

    expect(res.status).toBe(400);
  });

  it('rejects a normal user with 403 and an anonymous request with 401', async () => {
    const event = await createEvent({ name: 'Untouched' });

    const asUser = await update(event.id, { name: 'Hacked' }, userToken);
    const anonymous = await request(app).put(`/api/events/${event.id}`).send({ name: 'Hacked' });

    expect(asUser.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).name).toBe(
      'Untouched',
    );
  });
});

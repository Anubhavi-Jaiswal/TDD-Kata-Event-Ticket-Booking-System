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

const validEvent = () => ({
  eventCode: 'jazz-2027',
  name: 'Jazz Under the Stars',
  venue: 'Riverside Amphitheatre',
  category: 'MUSIC',
  description: 'An open-air evening of live jazz.',
  eventDate: daysFromNow(30).toISOString(),
  ticketPrice: '49.90',
  totalSeats: 200,
});

const create = (body: object, token = adminToken) =>
  request(app).post('/api/events').set(bearer(token)).send(body);

beforeEach(async () => {
  await resetDatabase();
  adminToken = tokenFor(await createUser({ role: 'ADMIN' }));
  userToken = tokenFor(await createUser());
});
afterAll(() => prisma.$disconnect());

describe('POST /api/events', () => {
  it('lets an admin create an event, with all seats available', async () => {
    const body = validEvent();

    const res = await create(body);

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Event created');
    expect(res.body.data).toEqual({
      id: expect.any(String),
      eventCode: 'JAZZ-2027',
      name: body.name,
      venue: body.venue,
      category: 'MUSIC',
      description: body.description,
      eventDate: body.eventDate,
      ticketPrice: '49.90',
      totalSeats: 200,
      availableSeats: 200,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('returns money as a 2-decimal string even for whole amounts', async () => {
    const res = await create({ ...validEvent(), ticketPrice: 50 });

    expect(res.status).toBe(201);
    expect(res.body.data.ticketPrice).toBe('50.00');
  });

  it('stores the date as an absolute instant (UTC) whatever offset is sent', async () => {
    const res = await create({ ...validEvent(), eventDate: '2030-06-01T20:00:00+05:30' });

    expect(res.status).toBe(201);
    expect(res.body.data.eventDate).toBe('2030-06-01T14:30:00.000Z');
  });

  it('rejects a normal user with 403', async () => {
    const res = await create(validEvent(), userToken);

    expect(res.status).toBe(403);
    expect(await prisma.event.count()).toBe(0);
  });

  it('rejects an anonymous request with 401', async () => {
    const res = await request(app).post('/api/events').send(validEvent());

    expect(res.status).toBe(401);
  });

  it('rejects a duplicate event code with 409, ignoring case', async () => {
    await createEvent({ eventCode: 'JAZZ-2027' });

    const res = await create(validEvent());

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      message: 'Event code already exists',
      errors: [],
    });
  });

  it.each([
    ['eventCode', { eventCode: 'ab' }],
    ['eventCode', { eventCode: 'has spaces!' }],
    ['name', { name: '  ' }],
    ['venue', { venue: '' }],
    ['category', { category: 'KARAOKE' }],
    ['description', { description: '' }],
    ['eventDate', { eventDate: 'next friday' }],
    ['eventDate', { eventDate: '2030-06-01T20:00:00' }],
    ['eventDate', { eventDate: daysFromNow(-1).toISOString() }],
    ['ticketPrice', { ticketPrice: '-5.00' }],
    ['ticketPrice', { ticketPrice: '10.999' }],
    ['ticketPrice', { ticketPrice: 'free' }],
    ['totalSeats', { totalSeats: 0 }],
    ['totalSeats', { totalSeats: 10.5 }],
    ['totalSeats', { totalSeats: '100' }],
  ])('rejects an invalid %s (%o) with 400', async (field, override) => {
    const res = await create({ ...validEvent(), ...override });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
    expect(await prisma.event.count()).toBe(0);
  });

  it('rejects a client-supplied availableSeats', async () => {
    const res = await create({ ...validEvent(), availableSeats: 5 });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({
      field: 'availableSeats',
      message: expect.any(String),
    });
  });
});

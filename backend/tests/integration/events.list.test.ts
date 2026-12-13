import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';
import { createEvent, daysFromNow } from '../setup/factories.js';

const app = createApp();
const list = (query = '') => request(app).get(`/api/events${query}`);
const codes = (res: request.Response) =>
  res.body.data.map((e: { eventCode: string }) => e.eventCode);

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('GET /api/events', () => {
  it('is public and returns upcoming events with the default meta', async () => {
    await createEvent({ eventCode: 'SOON', ticketPrice: '10.50' });

    const res = await list();

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Events retrieved');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].ticketPrice).toBe('10.50');
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 10,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });
  });

  it('excludes past events and events that have already started', async () => {
    await createEvent({ eventCode: 'PAST', eventDate: daysFromNow(-3) });
    await createEvent({ eventCode: 'STARTED', eventDate: new Date(Date.now() - 60_000) });
    await createEvent({ eventCode: 'UPCOMING', eventDate: daysFromNow(3) });

    const res = await list();

    expect(codes(res)).toEqual(['UPCOMING']);
    expect(res.body.meta.totalItems).toBe(1);
  });

  it('sorts by event date ascending by default', async () => {
    await createEvent({ eventCode: 'THIRD', eventDate: daysFromNow(30) });
    await createEvent({ eventCode: 'FIRST', eventDate: daysFromNow(1) });
    await createEvent({ eventCode: 'SECOND', eventDate: daysFromNow(10) });

    const res = await list();

    expect(codes(res)).toEqual(['FIRST', 'SECOND', 'THIRD']);
  });

  it('paginates with correct metadata', async () => {
    for (let day = 1; day <= 12; day++) {
      await createEvent({ eventCode: `DAY-${day}`, eventDate: daysFromNow(day) });
    }

    const res = await list('?page=3&limit=5');

    expect(codes(res)).toEqual(['DAY-11', 'DAY-12']);
    expect(res.body.meta).toEqual({
      page: 3,
      limit: 5,
      totalItems: 12,
      totalPages: 3,
      hasNextPage: false,
      hasPrevPage: true,
    });
  });

  it('returns an empty page (not an error) past the last page', async () => {
    await createEvent();

    const res = await list('?page=5');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toMatchObject({ page: 5, totalItems: 1, totalPages: 1 });
  });

  it('sorts by ticket price descending', async () => {
    await createEvent({ eventCode: 'CHEAP', ticketPrice: '5.00' });
    await createEvent({ eventCode: 'PRICEY', ticketPrice: '120.00' });
    await createEvent({ eventCode: 'MID', ticketPrice: '45.99' });

    const res = await list('?sortBy=ticketPrice&sortOrder=desc');

    expect(codes(res)).toEqual(['PRICEY', 'MID', 'CHEAP']);
  });

  it('sorts by name', async () => {
    await createEvent({ eventCode: 'B', name: 'Beta Fest' });
    await createEvent({ eventCode: 'A', name: 'Alpha Expo' });

    const res = await list('?sortBy=name');

    expect(codes(res)).toEqual(['A', 'B']);
  });

  it('keeps a stable order across pages when sort values tie', async () => {
    const sameDay = daysFromNow(5);
    for (let i = 1; i <= 6; i++) await createEvent({ eventCode: `TIE-${i}`, eventDate: sameDay });

    const page1 = await list('?limit=3&page=1');
    const page2 = await list('?limit=3&page=2');

    const seen = [...codes(page1), ...codes(page2)];
    expect(new Set(seen).size).toBe(6);
  });

  it.each([
    ['page=0', 'page'],
    ['page=abc', 'page'],
    ['page=1.5', 'page'],
    ['limit=0', 'limit'],
    ['limit=51', 'limit'],
    ['sortBy=availableSeats', 'sortBy'],
    ['sortOrder=up', 'sortOrder'],
    ['colour=blue', 'colour'],
  ])('rejects ?%s with 400', async (query, field) => {
    const res = await list(`?${query}`);

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
  });
});

describe('GET /api/events/:id', () => {
  it('returns a single event', async () => {
    const event = await createEvent({ ticketPrice: '19.99' });

    const res = await request(app).get(`/api/events/${event.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: event.id, ticketPrice: '19.99' });
  });

  it('still returns an event that has already started (the UI disables booking)', async () => {
    const event = await createEvent({ eventDate: daysFromNow(-1) });

    const res = await request(app).get(`/api/events/${event.id}`);

    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/events/2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Event not found', errors: [] });
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/events/not-a-uuid');

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'id', message: expect.any(String) });
  });
});

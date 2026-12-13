import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';
import { createEvent, daysFromNow } from '../setup/factories.js';

const app = createApp();
const search = (params: Record<string, string> = {}) =>
  request(app).get('/api/events/search').query(params);
const codes = (res: request.Response) =>
  res.body.data.map((e: { eventCode: string }) => e.eventCode).sort();

/**
 * A small catalogue covering every filter:
 *   code     name                  venue             category    day  price
 *   JAZZ     Late Night Jazz       Blue Note Club    MUSIC        5   40.00
 *   ROCK     Rock the River        Riverside Arena   MUSIC       20   75.50
 *   TECH     Tech Summit 2030      Convention Centre CONFERENCE  10  199.99
 *   CHESS    Chess Masters         Riverside Arena   SPORTS      40   15.00
 *   OLDJAZZ  Jazz Classics (past)  Blue Note Club    MUSIC       -2   40.00
 */
beforeEach(async () => {
  await resetDatabase();
  await createEvent({
    eventCode: 'JAZZ',
    name: 'Late Night Jazz',
    venue: 'Blue Note Club',
    category: 'MUSIC',
    eventDate: daysFromNow(5),
    ticketPrice: '40.00',
  });
  await createEvent({
    eventCode: 'ROCK',
    name: 'Rock the River',
    venue: 'Riverside Arena',
    category: 'MUSIC',
    eventDate: daysFromNow(20),
    ticketPrice: '75.50',
  });
  await createEvent({
    eventCode: 'TECH',
    name: 'Tech Summit 2030',
    venue: 'Convention Centre',
    category: 'CONFERENCE',
    eventDate: daysFromNow(10),
    ticketPrice: '199.99',
  });
  await createEvent({
    eventCode: 'CHESS',
    name: 'Chess Masters',
    venue: 'Riverside Arena',
    category: 'SPORTS',
    eventDate: daysFromNow(40),
    ticketPrice: '15.00',
  });
  await createEvent({
    eventCode: 'OLDJAZZ',
    name: 'Jazz Classics',
    venue: 'Blue Note Club',
    category: 'MUSIC',
    eventDate: daysFromNow(-2),
    ticketPrice: '40.00',
  });
});
afterAll(() => prisma.$disconnect());

describe('GET /api/events/search', () => {
  it('with no filters returns all upcoming events', async () => {
    const res = await search();

    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['CHESS', 'JAZZ', 'ROCK', 'TECH']);
  });

  it('searches by name, case-insensitively, as a substring', async () => {
    const res = await search({ name: 'jAzZ' });

    expect(codes(res)).toEqual(['JAZZ']); // the past "Jazz Classics" is excluded
  });

  it('searches by venue', async () => {
    const res = await search({ venue: 'riverside' });

    expect(codes(res)).toEqual(['CHESS', 'ROCK']);
  });

  it('filters by category', async () => {
    const res = await search({ category: 'MUSIC' });

    expect(codes(res)).toEqual(['JAZZ', 'ROCK']);
  });

  it('filters by date range, inclusive at both ends', async () => {
    const jazz = await prisma.event.findUniqueOrThrow({ where: { eventCode: 'JAZZ' } });
    const tech = await prisma.event.findUniqueOrThrow({ where: { eventCode: 'TECH' } });

    const res = await search({
      startDate: jazz.eventDate.toISOString(),
      endDate: tech.eventDate.toISOString(),
    });

    expect(codes(res)).toEqual(['JAZZ', 'TECH']);
  });

  it('never returns past events, even when startDate is in the past', async () => {
    const res = await search({ startDate: daysFromNow(-10).toISOString(), name: 'jazz' });

    expect(codes(res)).toEqual(['JAZZ']);
  });

  it('filters by minimum and maximum price, inclusive', async () => {
    const res = await search({ minPrice: '40', maxPrice: '75.50' });

    expect(codes(res)).toEqual(['JAZZ', 'ROCK']);
  });

  it('filters by minimum price alone', async () => {
    const res = await search({ minPrice: '199.99' });

    expect(codes(res)).toEqual(['TECH']);
  });

  it('combines filters with AND', async () => {
    const res = await search({ category: 'MUSIC', venue: 'river', maxPrice: '100' });

    expect(codes(res)).toEqual(['ROCK']);
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await search({ category: 'COMEDY' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.totalItems).toBe(0);
  });

  it('paginates the filtered results with matching meta', async () => {
    const res = await search({ category: 'MUSIC', limit: '1', page: '2', sortBy: 'eventDate' });

    expect(res.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK']);
    expect(res.body.meta).toMatchObject({ page: 2, limit: 1, totalItems: 2, totalPages: 2 });
  });

  it('ignores empty filter values sent by forms', async () => {
    const res = await search({ name: '', venue: '   ', category: '' });

    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['CHESS', 'JAZZ', 'ROCK', 'TECH']);
  });

  it('treats % and _ in search text literally, not as SQL wildcards', async () => {
    const percent = await search({ name: '%' });
    const underscore = await search({ name: 'R_ck' });

    expect(percent.body.data).toEqual([]);
    expect(underscore.body.data).toEqual([]);
  });

  it('still finds names that really contain % or _', async () => {
    await createEvent({ eventCode: 'PCT', name: '100% Vinyl Night' });

    const res = await search({ name: '100%' });

    expect(codes(res)).toEqual(['PCT']);
  });

  it.each([
    [{ category: 'KARAOKE' }, 'category'],
    [{ minPrice: 'cheap' }, 'minPrice'],
    [{ maxPrice: '-1' }, 'maxPrice'],
    [{ minPrice: '100', maxPrice: '50' }, 'maxPrice'],
    [{ startDate: 'tomorrow' }, 'startDate'],
    [
      { startDate: daysFromNow(10).toISOString(), endDate: daysFromNow(5).toISOString() },
      'endDate',
    ],
    [{ name: 'x'.repeat(101) }, 'name'],
  ])('rejects invalid filters %o with 400', async (params, field) => {
    const res = await search(params);

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
  });
});

/**
 * Inputs found by probing the running API that used to cause 500 errors.
 * A client mistake must always be a 4xx with a useful message.
 */
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createUser } from '../setup/factories.js';

const app = createApp();
const NUL = '\u0000';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('NUL characters (PostgreSQL text cannot store them)', () => {
  it('are rejected in a request body with a 400 naming the field', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: `Ali${NUL}ce`, email: 'alice@example.com', password: 'secret123' });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({
      field: 'name',
      message: 'Must not contain NUL characters',
    });
    expect(await prisma.user.count()).toBe(0);
  });

  it('are rejected in query parameters', async () => {
    const res = await request(app)
      .get('/api/events/search')
      .query({ name: `a${NUL}b` });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({
      field: 'name',
      message: 'Must not contain NUL characters',
    });
  });

  it('are rejected inside admin event payloads', async () => {
    const admin = await createUser({ role: 'ADMIN' });

    const res = await request(app)
      .post('/api/events')
      .set(bearer(tokenFor(admin)))
      .send({
        eventCode: 'NUL-1',
        name: 'Fine',
        venue: `Hall${NUL}`,
        category: 'MUSIC',
        description: 'x',
        eventDate: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: '10.00',
        totalSeats: 10,
      });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({
      field: 'venue',
      message: 'Must not contain NUL characters',
    });
  });
});

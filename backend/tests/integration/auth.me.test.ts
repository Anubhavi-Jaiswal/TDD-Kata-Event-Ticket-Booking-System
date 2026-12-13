import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { bearer, tokenFor } from '../setup/auth.js';
import { resetDatabase } from '../setup/db.js';
import { createUser } from '../setup/factories.js';

const app = createApp();
const me = () => request(app).get('/api/auth/me');

const unauthorized = (message: string) => ({ success: false, message, errors: [] });

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('GET /api/auth/me (authenticate middleware)', () => {
  it('returns the current user for a valid token', async () => {
    const user = await createUser();

    const res = await me().set(bearer(tokenFor(user)));

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'USER',
      createdAt: user.createdAt.toISOString(),
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('rejects a request with no Authorization header', async () => {
    const res = await me();

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Authentication required'));
  });

  it('rejects a non-Bearer Authorization scheme', async () => {
    const user = await createUser();

    const res = await me().set('Authorization', `Basic ${tokenFor(user)}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Authentication required'));
  });

  it('rejects a malformed token', async () => {
    const res = await me().set(bearer('not.a.jwt'));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Invalid token'));
  });

  it('rejects a token signed with a different secret', async () => {
    const user = await createUser();
    const forged = tokenFor(user, { secret: 'some-other-secret-that-is-32-chars-long!!' });

    const res = await me().set(bearer(forged));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Invalid token'));
  });

  it('rejects an unsigned "alg: none" token', async () => {
    const user = await createUser();
    const unsigned = jwt.sign({ role: 'ADMIN' }, null, { subject: user.id, algorithm: 'none' });

    const res = await me().set(bearer(unsigned));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Invalid token'));
  });

  it('rejects an expired token with a specific message', async () => {
    const user = await createUser();
    const expired = tokenFor(user, { expiresIn: -10 });

    const res = await me().set(bearer(expired));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Token expired'));
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const user = await createUser();
    const token = tokenFor(user);
    await prisma.user.delete({ where: { id: user.id } });

    const res = await me().set(bearer(token));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('User no longer exists'));
  });

  it.each([
    ['no subject', { role: 'USER' }, {}],
    ['an unknown role', { role: 'SUPERUSER' }, { subject: 'some-id' }],
    ['no role', {}, { subject: 'some-id' }],
  ])('rejects a correctly signed token with %s', async (_case, payload, options) => {
    const token = jwt.sign(payload, process.env.JWT_SECRET!, { algorithm: 'HS256', ...options });

    const res = await me().set(bearer(token));

    expect(res.status).toBe(401);
    expect(res.body).toEqual(unauthorized('Invalid token'));
  });
});

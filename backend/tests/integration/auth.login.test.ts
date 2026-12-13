import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';
import { createUser, DEFAULT_PASSWORD } from '../setup/factories.js';

const app = createApp();
const login = (body: object) => request(app).post('/api/auth/login').send(body);

const INVALID_CREDENTIALS = {
  success: false,
  message: 'Invalid email or password',
  errors: [],
};

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/login', () => {
  it('returns the user and a token for correct credentials', async () => {
    const user = await createUser({ email: 'bob@example.com' });

    const res = await login({ email: 'bob@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Login successful');
    expect(res.body.data.user).toEqual({
      id: user.id,
      name: user.name,
      email: 'bob@example.com',
      role: 'USER',
      createdAt: user.createdAt.toISOString(),
    });
    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(payload.sub).toBe(user.id);
  });

  it('never exposes the password hash', async () => {
    await createUser({ email: 'bob@example.com' });

    const res = await login({ email: 'bob@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('matches the email case-insensitively', async () => {
    await createUser({ email: 'bob@example.com' });

    const res = await login({ email: '  BOB@Example.com ', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
  });

  it('puts the ADMIN role in the token of an admin', async () => {
    await createUser({ email: 'admin@example.com', role: 'ADMIN' });

    const res = await login({ email: 'admin@example.com', password: DEFAULT_PASSWORD });

    expect(res.body.data.user.role).toBe('ADMIN');
    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(payload.role).toBe('ADMIN');
  });

  it('rejects an incorrect password with 401', async () => {
    await createUser({ email: 'bob@example.com' });

    const res = await login({ email: 'bob@example.com', password: 'wrong-password1' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual(INVALID_CREDENTIALS);
  });

  it('gives an unknown email the SAME 401 as a wrong password (no account enumeration)', async () => {
    const res = await login({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body).toEqual(INVALID_CREDENTIALS);
  });

  it.each([
    ['missing email', { password: DEFAULT_PASSWORD }, 'email'],
    ['missing password', { email: 'bob@example.com' }, 'password'],
    ['malformed email', { email: 'bob', password: DEFAULT_PASSWORD }, 'email'],
  ])('rejects a %s with 400', async (_case, body, field) => {
    const res = await login(body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field, message: expect.any(String) });
  });
});

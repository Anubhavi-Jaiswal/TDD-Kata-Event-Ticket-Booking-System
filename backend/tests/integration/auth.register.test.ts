import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';

const app = createApp();
const validBody = { name: 'Alice Doe', email: 'alice@example.com', password: 'secret123' };

const register = (body: object) => request(app).post('/api/auth/register').send(body);

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/register', () => {
  it('creates a USER account and returns the user with a token', async () => {
    const res = await register(validBody);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Registration successful');
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Alice Doe',
      email: 'alice@example.com',
      role: 'USER',
      createdAt: expect.any(String),
    });
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('issues a JWT carrying the user id and role', async () => {
    const res = await register(validBody);

    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(payload.sub).toBe(res.body.data.user.id);
    expect(payload.role).toBe('USER');
    expect(payload.exp).toBeGreaterThan(payload.iat!);
  });

  it('never exposes the password or its hash', async () => {
    const res = await register(validBody);
    expect(res.status).toBe(201);

    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('passwordHash');
    expect(raw).not.toContain(validBody.password);
  });

  it('stores a bcrypt hash, not the plaintext password', async () => {
    await register(validBody);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: validBody.email } });
    expect(user.passwordHash).not.toBe(validBody.password);
    expect(await bcrypt.compare(validBody.password, user.passwordHash)).toBe(true);
  });

  it('trims and lowercases the email', async () => {
    const res = await register({ ...validBody, email: '  Alice@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('alice@example.com');
  });

  it('rejects a duplicate email with 409, ignoring case', async () => {
    await register(validBody);

    const res = await register({ ...validBody, email: 'ALICE@example.com' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      message: 'Email is already registered',
      errors: [],
    });
  });

  it('lets only one of two simultaneous registrations with the same email succeed', async () => {
    const [a, b] = await Promise.all([register(validBody), register(validBody)]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects an invalid email with 400 and a field error', async () => {
    const res = await register({ ...validBody, email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors).toContainEqual({ field: 'email', message: expect.any(String) });
  });

  it.each([
    ['shorter than 8 characters', 'abc123'],
    ['without a digit', 'onlyletters'],
    ['without a letter', '12345678'],
    ['longer than 72 characters', `a1${'x'.repeat(71)}`],
  ])('rejects a password %s', async (_case, password) => {
    const res = await register({ ...validBody, password });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'password', message: expect.any(String) });
  });

  it('rejects a missing or blank name', async () => {
    const missing = await register({ email: validBody.email, password: validBody.password });
    const blank = await register({ ...validBody, name: '   ' });

    expect(missing.status).toBe(400);
    expect(blank.status).toBe(400);
    expect(blank.body.errors).toContainEqual({ field: 'name', message: expect.any(String) });
  });

  it('refuses a request that tries to set role ADMIN, and creates no user', async () => {
    const res = await register({ ...validBody, role: 'ADMIN' });

    expect(res.status).toBe(400);
    expect(res.body.errors).toContainEqual({ field: 'role', message: expect.any(String) });
    expect(await prisma.user.count()).toBe(0);
  });
});

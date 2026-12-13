import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedAdmin } from '../../prisma/seedAdmin.js';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';
import { createUser, DEFAULT_PASSWORD } from '../setup/factories.js';

const credentials = { name: 'Site Admin', email: 'admin@example.com', password: 'Adm1nPassw0rd' };

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('seedAdmin', () => {
  it('creates an ADMIN with a bcrypt-hashed password', async () => {
    await seedAdmin(credentials);

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: credentials.email } });
    expect(admin.role).toBe('ADMIN');
    expect(await bcrypt.compare(credentials.password, admin.passwordHash)).toBe(true);
  });

  it('produces an account that can log in and receives the ADMIN role', async () => {
    await seedAdmin(credentials);

    const res = await request(createApp())
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('ADMIN');
  });

  it('is idempotent: running twice leaves one admin', async () => {
    await seedAdmin(credentials);
    await seedAdmin(credentials);

    expect(await prisma.user.count({ where: { email: credentials.email } })).toBe(1);
  });

  it('promotes an existing USER with that email but keeps their password', async () => {
    await createUser({ email: credentials.email });

    await seedAdmin(credentials);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: credentials.email } });
    expect(user.role).toBe('ADMIN');
    expect(await bcrypt.compare(DEFAULT_PASSWORD, user.passwordHash)).toBe(true);
  });

  it('normalises the email like registration does', async () => {
    await seedAdmin({ ...credentials, email: '  Admin@Example.COM ' });

    expect(await prisma.user.count({ where: { email: 'admin@example.com' } })).toBe(1);
  });

  it('refuses a weak password', async () => {
    await expect(seedAdmin({ ...credentials, password: 'admin' })).rejects.toThrow(/password/i);
    expect(await prisma.user.count()).toBe(0);
  });

  it('refuses missing credentials', async () => {
    await expect(seedAdmin({ name: 'x', email: undefined, password: undefined })).rejects.toThrow(
      /ADMIN_EMAIL|ADMIN_PASSWORD|email|password/i,
    );
  });
});

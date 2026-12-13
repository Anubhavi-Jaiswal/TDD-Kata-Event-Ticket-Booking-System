import bcrypt from 'bcrypt';
import { prisma } from '../../src/config/prisma.js';

export const DEFAULT_PASSWORD = 'secret123';

let counter = 0;

/** Inserts a user straight into the database (bypassing the API) for test setup. */
export async function createUser(
  overrides: { name?: string; email?: string; password?: string; role?: 'USER' | 'ADMIN' } = {},
) {
  counter += 1;
  const { password = DEFAULT_PASSWORD, ...rest } = overrides;
  return prisma.user.create({
    data: {
      name: `User ${counter}`,
      email: `user${counter}@example.com`,
      passwordHash: await bcrypt.hash(password, 4),
      ...rest,
    },
  });
}

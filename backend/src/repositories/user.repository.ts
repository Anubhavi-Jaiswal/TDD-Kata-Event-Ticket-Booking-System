import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * The only user fields that may leave the server. Selecting them explicitly (instead of
 * deleting passwordHash afterwards) means the hash is never even loaded for these queries.
 */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export const userRepository = {
  create(data: { name: string; email: string; passwordHash: string }): Promise<PublicUser> {
    return prisma.user.create({ data, select: publicUserSelect });
  },

  findById(id: string): Promise<PublicUser | null> {
    return prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  },

  /** The one query that loads the hash: used only to verify a login. */
  findByEmailWithPasswordHash(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });
  },
};

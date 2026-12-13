import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from './env.js';

/**
 * One PrismaClient for the whole process (it owns a connection pool).
 * Prisma 7 talks to PostgreSQL through the `pg` driver adapter.
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});

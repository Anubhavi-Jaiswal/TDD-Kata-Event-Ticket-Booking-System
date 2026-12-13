/**
 * Development seed. Run with `npm run db:seed` (uses DATABASE_URL from .env).
 * Demo events are added in a later phase.
 */
import { prisma } from '../src/config/prisma.js';
import { seedAdmin } from './seedAdmin.js';

async function main() {
  const admin = await seedAdmin({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  console.log(`Admin ready: ${admin.email}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import { prisma } from '../../src/config/prisma.js';

/** Empties every table so each test starts from a known, empty state. */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
}

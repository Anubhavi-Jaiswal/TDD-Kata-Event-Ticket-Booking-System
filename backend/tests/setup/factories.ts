import bcrypt from 'bcrypt';
import { prisma } from '../../src/config/prisma.js';
import type { Prisma } from '../../src/generated/prisma/client.js';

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

/** A Date `days` from now (negative = in the past). */
export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

/** Inserts an event straight into the database. Defaults to an upcoming event. */
export async function createEvent(overrides: Partial<Prisma.EventUncheckedCreateInput> = {}) {
  counter += 1;
  const totalSeats = overrides.totalSeats ?? 100;
  return prisma.event.create({
    data: {
      eventCode: `EVT-${counter}`,
      name: `Event ${counter}`,
      venue: 'Main Hall',
      category: 'MUSIC',
      description: 'A test event',
      eventDate: daysFromNow(30),
      ticketPrice: '25.00',
      totalSeats,
      availableSeats: totalSeats,
      ...overrides,
    },
  });
}

/** Inserts a booking directly. The price snapshot is taken from the event; seats are NOT adjusted. */
export async function createBooking({
  userId,
  eventId,
  tickets = 1,
  status = 'CONFIRMED',
  bookedAt,
}: {
  userId: string;
  eventId: string;
  tickets?: number;
  status?: 'CONFIRMED' | 'CANCELLED';
  bookedAt?: Date;
}) {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets,
      status,
      bookedAt,
      ticketPriceAtBooking: event.ticketPrice,
      totalPrice: event.ticketPrice.mul(tickets),
    },
  });
}

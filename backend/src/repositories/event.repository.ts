import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  MAX_SEATS,
  type CreateEventInput,
  type UpdateEventInput,
} from '../validators/event.validators.js';

export interface FindEventsOptions {
  where: Prisma.EventWhereInput;
  orderBy: Prisma.EventOrderByWithRelationInput;
  skip: number;
  take: number;
}

export const eventRepository = {
  create(data: CreateEventInput) {
    return prisma.event.create({ data: { ...data, availableSeats: data.totalSeats } });
  },

  update(id: string, data: UpdateEventInput) {
    return prisma.event.update({ where: { id }, data });
  },

  delete(id: string) {
    return prisma.event.delete({ where: { id } });
  },

  /**
   * ONE conditional UPDATE: the database increments both counters itself (no read-modify-
   * write, so concurrent additions can't overwrite each other) and only if the new total
   * stays within MAX_SEATS. Returns the updated event, or null if nothing matched.
   */
  async addSeats(id: string, seats: number) {
    const [event] = await prisma.event.updateManyAndReturn({
      where: { id, totalSeats: { lte: MAX_SEATS - seats } },
      data: { totalSeats: { increment: seats }, availableSeats: { increment: seats } },
    });
    return event ?? null;
  },

  /** Atomic increment (no read-modify-write); the CHECK constraint guards the range. */
  restoreSeats(tx: Prisma.TransactionClient, id: string, tickets: number) {
    return tx.event.update({ where: { id }, data: { availableSeats: { increment: tickets } } });
  },

  findById(id: string, db: Prisma.TransactionClient = prisma) {
    return db.event.findUnique({ where: { id } });
  },

  /**
   * THE overbooking guard: check and reserve in ONE conditional UPDATE ... RETURNING.
   * Concurrent requests for the same row queue on its lock; each re-checks the WHERE
   * against the latest committed seats, so the total booked can never exceed capacity.
   * Returns the updated event (with the current price), or null if any condition failed.
   */
  async reserveSeats(tx: Prisma.TransactionClient, id: string, tickets: number, now: Date) {
    const [event] = await tx.event.updateManyAndReturn({
      where: { id, availableSeats: { gte: tickets }, eventDate: { gt: now } },
      data: { availableSeats: { decrement: tickets } },
    });
    return event ?? null;
  },

  /** One page of events plus the total count, read in a single transaction (consistent). */
  async findPage({ where, orderBy, skip, take }: FindEventsOptions) {
    const [items, totalItems] = await prisma.$transaction([
      // `id` as a tie-breaker gives a total order, so rows never repeat or vanish
      // between pages when several events share the same sort value.
      prisma.event.findMany({ where, orderBy: [orderBy, { id: 'asc' }], skip, take }),
      prisma.event.count({ where }),
    ]);
    return { items, totalItems };
  },
};

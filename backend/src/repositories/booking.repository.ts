import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

/** The event summary embedded in every booking response. */
export const bookingWithEvent = {
  event: {
    select: { id: true, eventCode: true, name: true, venue: true, category: true, eventDate: true },
  },
} satisfies Prisma.BookingInclude;

export type BookingWithEvent = Prisma.BookingGetPayload<{ include: typeof bookingWithEvent }>;

/** Write methods take the transaction client, so they run inside the caller's transaction. */
export const bookingRepository = {
  create(
    tx: Prisma.TransactionClient,
    data: Prisma.BookingUncheckedCreateInput,
  ): Promise<BookingWithEvent> {
    return tx.booking.create({ data, include: bookingWithEvent });
  },

  findByIdWithEvent(tx: Prisma.TransactionClient, id: string) {
    return tx.booking.findUnique({ where: { id }, include: { event: true } });
  },

  /**
   * THE double-cancellation guard: flips CONFIRMED -> CANCELLED in one conditional UPDATE.
   * Concurrent cancels queue on the row lock and re-check the status, so exactly one of
   * them matches. Returns the cancelled booking, or null if it was no longer CONFIRMED.
   */
  async markCancelled(
    tx: Prisma.TransactionClient,
    id: string,
    now: Date,
  ): Promise<BookingWithEvent | null> {
    const [booking] = await tx.booking.updateManyAndReturn({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CANCELLED', cancelledAt: now },
      include: bookingWithEvent,
    });
    return booking ?? null;
  },

  /** Newest first, with `id` as tie-breaker; served by the (userId, bookedAt DESC) index. */
  findByUser(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: bookingWithEvent,
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
    });
  },
};

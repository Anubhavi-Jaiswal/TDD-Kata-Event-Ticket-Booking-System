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

  /** Newest first, with `id` as tie-breaker; served by the (userId, bookedAt DESC) index. */
  findByUser(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: bookingWithEvent,
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
    });
  },
};

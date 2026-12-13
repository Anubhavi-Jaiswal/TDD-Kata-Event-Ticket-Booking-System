import type { Prisma } from '../generated/prisma/client.js';

/** The event summary embedded in every booking response. */
export const bookingWithEvent = {
  event: {
    select: { id: true, eventCode: true, name: true, venue: true, category: true, eventDate: true },
  },
} satisfies Prisma.BookingInclude;

export type BookingWithEvent = Prisma.BookingGetPayload<{ include: typeof bookingWithEvent }>;

/** Methods take the transaction client, so they always run inside the caller's transaction. */
export const bookingRepository = {
  create(
    tx: Prisma.TransactionClient,
    data: Prisma.BookingUncheckedCreateInput,
  ): Promise<BookingWithEvent> {
    return tx.booking.create({ data, include: bookingWithEvent });
  },
};

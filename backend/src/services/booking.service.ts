import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { bookingRepository } from '../repositories/booking.repository.js';
import { eventRepository } from '../repositories/event.repository.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { toBookingResponse } from '../utils/serializers.js';

/** Called only when the conditional reservation matched nothing: explains precisely why. */
async function whyReservationFailed(tx: Prisma.TransactionClient, eventId: string, now: Date) {
  const event = await eventRepository.findById(eventId, tx);
  if (!event) return new NotFoundError('Event not found');
  if (event.eventDate <= now) return new ConflictError('Event has already started');
  return new ConflictError(`Not enough seats available: ${event.availableSeats} left`);
}

export const bookingService = {
  /**
   * Reserve seats and record the booking in ONE transaction:
   *  1. conditional UPDATE decrements seats only if the event exists, has not started and
   *     has enough seats (atomic: safe under concurrent requests);
   *  2. insert the booking with the price read from that same locked row.
   * If step 2 fails, the transaction rolls back step 1, so seats only ever decrease
   * together with a successful booking.
   */
  async book(userId: string, eventId: string, tickets: number) {
    const booking = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const event = await eventRepository.reserveSeats(tx, eventId, tickets, now);
      if (!event) throw await whyReservationFailed(tx, eventId, now);

      return bookingRepository.create(tx, {
        userId,
        eventId,
        tickets,
        ticketPriceAtBooking: event.ticketPrice,
        totalPrice: event.ticketPrice.mul(tickets), // Decimal arithmetic, never floats
      });
    });
    return toBookingResponse(booking);
  },

  /**
   * Cancel and restore seats in ONE transaction. The status flip is conditional
   * (CONFIRMED -> CANCELLED), so if two cancels race only one succeeds, and the seat
   * restoration that follows it in the same transaction therefore happens exactly once.
   */
  async cancel(userId: string, bookingId: string) {
    const booking = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const existing = await bookingRepository.findByIdWithEvent(tx, bookingId);
      if (!existing) throw new NotFoundError('Booking not found');
      // Only the owner, whatever their role (an admin cannot cancel for someone else).
      if (existing.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }
      if (existing.event.eventDate <= now) throw new ConflictError('Event has already started');

      const cancelled = await bookingRepository.markCancelled(tx, bookingId, now);
      if (!cancelled) throw new ConflictError('Booking is already cancelled');

      await eventRepository.restoreSeats(tx, existing.eventId, existing.tickets);
      return cancelled;
    });
    return toBookingResponse(booking);
  },

  async listForUser(userId: string) {
    const bookings = await bookingRepository.findByUser(userId);
    return bookings.map(toBookingResponse);
  },
};

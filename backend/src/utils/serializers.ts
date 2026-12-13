import type { Event } from '../generated/prisma/client.js';
import type { BookingWithEvent } from '../repositories/booking.repository.js';

export type EventResponse = Omit<Event, 'ticketPrice'> & { ticketPrice: string };

/** Decimal -> fixed 2-decimal string ("50.00"), so clients never parse money as a float. */
export function toEventResponse(event: Event): EventResponse {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

export function toBookingResponse(booking: BookingWithEvent) {
  return {
    ...booking,
    ticketPriceAtBooking: booking.ticketPriceAtBooking.toFixed(2),
    totalPrice: booking.totalPrice.toFixed(2),
  };
}

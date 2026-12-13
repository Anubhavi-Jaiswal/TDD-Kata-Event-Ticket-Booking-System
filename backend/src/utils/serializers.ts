import type { Event } from '../generated/prisma/client.js';

export type EventResponse = Omit<Event, 'ticketPrice'> & { ticketPrice: string };

/** Decimal -> fixed 2-decimal string ("50.00"), so clients never parse money as a float. */
export function toEventResponse(event: Event): EventResponse {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

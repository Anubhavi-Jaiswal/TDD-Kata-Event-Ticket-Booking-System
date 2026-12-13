import type { Booking } from '../types/api.ts';
import { hasStarted } from './formatDate.ts';

/** A booking can be cancelled only while confirmed and before its event starts. */
export function isCancellable(booking: Booking): boolean {
  return booking.status === 'CONFIRMED' && !hasStarted(booking.event.eventDate);
}

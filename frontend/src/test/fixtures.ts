import type { Booking, Event, PaginationMeta, User } from '../types/api.ts';

const DAY = 86_400_000;
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString();

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    name: 'Alice Doe',
    email: 'alice@example.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export const makeAdmin = (overrides: Partial<User> = {}) =>
  makeUser({
    id: 'admin-1',
    name: 'Ada Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
    ...overrides,
  });

let eventSeq = 0;
export function makeEvent(overrides: Partial<Event> = {}): Event {
  eventSeq += 1;
  return {
    id: `event-${eventSeq}`,
    eventCode: `EVT-${eventSeq}`,
    name: `Event ${eventSeq}`,
    venue: 'Riverside Hall',
    category: 'MUSIC',
    description: 'A night to remember.',
    eventDate: daysFromNow(10),
    ticketPrice: '499.00',
    totalSeats: 100,
    availableSeats: 80,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const event = makeEvent();
  return {
    id: 'booking-1',
    userId: 'user-1',
    eventId: event.id,
    tickets: 2,
    ticketPriceAtBooking: '499.00',
    totalPrice: '998.00',
    status: 'CONFIRMED',
    bookedAt: '2026-12-01T10:00:00.000Z',
    cancelledAt: null,
    updatedAt: '2026-12-01T10:00:00.000Z',
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      eventDate: event.eventDate,
    },
    ...overrides,
  };
}

export function pageMeta(overrides: Partial<PaginationMeta> = {}): PaginationMeta {
  return {
    page: 1,
    limit: 12,
    totalItems: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
    ...overrides,
  };
}

// Shapes of the backend's JSON (backend/openapi.yaml). Money is a decimal string, dates are
// ISO 8601 UTC strings.

export type Role = 'USER' | 'ADMIN';

export const CATEGORIES = [
  'MUSIC',
  'SPORTS',
  'CONFERENCE',
  'THEATRE',
  'COMEDY',
  'WORKSHOP',
  'FESTIVAL',
  'OTHER',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  description: string;
  eventDate: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  updatedAt: string;
  event: Pick<Event, 'id' | 'eventCode' | 'name' | 'venue' | 'category' | 'eventDate'>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface Page<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface AuthResult {
  user: User;
  token: string;
}

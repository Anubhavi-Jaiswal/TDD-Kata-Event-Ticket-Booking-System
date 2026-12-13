import { z } from 'zod';
import { EventCategory } from '../generated/prisma/enums.js';

export const MAX_SEATS = 100_000;

/** Normalised to uppercase so "jazz-01" and "JAZZ-01" are the same code (blueprint D-5). */
const eventCode = z
  .string({ error: 'Event code is required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, 'Event code must be 3-20 letters, digits or hyphens');

const text = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

/**
 * A timestamp WITH a timezone (Z or ±hh:mm), so the instant is unambiguous; a bare
 * "2030-06-01T20:00:00" is rejected rather than guessed. Becomes a Date (stored as UTC).
 */
const futureDate = z.iso
  .datetime({
    offset: true,
    error: 'Event date must be an ISO 8601 date-time with a timezone, e.g. 2030-06-01T20:00:00Z',
  })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() > Date.now(), 'Event date must be in the future');

/**
 * Money is never handled as a JS float. Accepts "49.90" or 49.9, validates it as a decimal
 * string (max 99,999,999.99 to fit NUMERIC(10,2)) and passes the STRING to Prisma's Decimal.
 */
export const money = z
  .union([z.string().trim(), z.number()], { error: 'Must be an amount, e.g. "49.90"' })
  .transform((value) => String(value))
  .pipe(
    z
      .string()
      .regex(
        /^\d{1,8}(\.\d{1,2})?$/,
        'Must be a non-negative amount with at most 2 decimal places',
      ),
  );

const seatCount = (label: string) =>
  z
    .number({ error: `${label} must be a whole number` })
    .int(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`)
    .max(MAX_SEATS, `${label} must be at most ${MAX_SEATS}`);

// Strict: availableSeats is derived by the server and can never be sent by a client.
export const createEventSchema = z.strictObject({
  eventCode,
  name: text('Name', 150),
  venue: text('Venue', 150),
  category: z.enum(EventCategory, { error: 'Unknown category' }),
  description: text('Description', 5000),
  eventDate: futureDate,
  ticketPrice: money,
  totalSeats: seatCount('Total seats'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

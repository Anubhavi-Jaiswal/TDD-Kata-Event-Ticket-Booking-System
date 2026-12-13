import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';
import { EventCategory } from '../generated/prisma/enums.js';

const { Decimal } = Prisma;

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

/**
 * Any subset of the descriptive fields, date and price. Capacity is deliberately absent
 * (blueprint D-7): seat counts only change through add-seats, which keeps
 * 0 <= availableSeats <= totalSeats trivially true. Strict, so sending them is a 400.
 */
export const updateEventSchema = createEventSchema
  .omit({ totalSeats: true })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const addSeatsSchema = z.strictObject({
  seats: seatCount('Seats'),
});

export const eventIdParamSchema = z.strictObject({
  id: z.uuid({ error: 'Must be a valid event id' }),
});

/** Query strings arrive as text, so numbers are coerced, then range-checked. */
const positiveInt = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a whole number` })
    .int(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`);

export const EVENT_SORT_FIELDS = ['eventDate', 'ticketPrice', 'name', 'createdAt'] as const;

export const listEventsQuerySchema = z.strictObject({
  page: positiveInt('Page').default(1),
  limit: positiveInt('Limit').max(50, 'Limit must be at most 50').default(10),
  sortBy: z.enum(EVENT_SORT_FIELDS, { error: 'Unsupported sort field' }).default('eventDate'),
  sortOrder: z.enum(['asc', 'desc'], { error: 'Sort order must be asc or desc' }).default('asc'),
});

/** Forms often send empty fields ("?name="); treat blank values as "no filter". */
const optionalFilter = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );

const isoDateTime = z.iso
  .datetime({ offset: true, error: 'Must be an ISO 8601 date-time with a timezone' })
  .transform((value) => new Date(value));

export const searchEventsQuerySchema = listEventsQuerySchema
  .extend({
    name: optionalFilter(z.string().trim().max(100, 'Name must be at most 100 characters')),
    venue: optionalFilter(z.string().trim().max(100, 'Venue must be at most 100 characters')),
    category: optionalFilter(z.enum(EventCategory, { error: 'Unknown category' })),
    startDate: optionalFilter(isoDateTime),
    endDate: optionalFilter(isoDateTime),
    minPrice: optionalFilter(money),
    maxPrice: optionalFilter(money),
  })
  .superRefine((query, ctx) => {
    // Compared as Decimals, never as floats.
    if (query.minPrice && query.maxPrice && new Decimal(query.minPrice).gt(query.maxPrice)) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: 'Maximum price must be greater than or equal to minimum price',
      });
    }
    if (query.startDate && query.endDate && query.startDate > query.endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date must be on or after start date',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;

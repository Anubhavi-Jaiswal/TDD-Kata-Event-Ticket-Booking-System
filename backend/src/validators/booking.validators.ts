import { z } from 'zod';

/** Per-booking cap (blueprint D-10): bounds abuse and keeps totals well within NUMERIC(12,2). */
export const MAX_TICKETS_PER_BOOKING = 10;

// z.number(): a JSON number only, so "2" (string), 1.5, 0 and -1 are all rejected.
export const bookTicketsSchema = z.strictObject({
  tickets: z
    .number({ error: 'Tickets must be a whole number' })
    .int('Tickets must be a whole number')
    .min(1, 'You must book at least 1 ticket')
    .max(
      MAX_TICKETS_PER_BOOKING,
      `You can book at most ${MAX_TICKETS_PER_BOOKING} tickets at a time`,
    ),
});

export const bookingIdParamSchema = z.strictObject({
  id: z.uuid({ error: 'Must be a valid booking id' }),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

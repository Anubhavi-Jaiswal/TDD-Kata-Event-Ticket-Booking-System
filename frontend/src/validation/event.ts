import { z } from 'zod';
import { CATEGORIES, type Category } from '../types/api.ts';

// Mirrors backend/src/validators/event.validators.ts for instant feedback; the server
// re-validates everything. Form values stay strings (as inputs give them) and are
// converted to API types on submit.

export const MAX_SEATS = 100_000;

const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const eventFormSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .regex(/^[A-Za-z0-9-]{3,20}$/, 'Use 3–20 letters, digits or hyphens'),
  name: text('Name', 150),
  venue: text('Venue', 150),
  category: z
    .string()
    .refine((value) => (CATEGORIES as readonly string[]).includes(value), 'Choose a category'),
  description: text('Description', 5000),
  eventDate: z
    .string()
    .min(1, 'Date and time is required')
    .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Enter a valid date and time')
    .refine((value) => new Date(value).getTime() > Date.now(), 'Event date must be in the future'),
  ticketPrice: z
    .string()
    .trim()
    .min(1, 'Ticket price is required')
    .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Use a price like 499 or 499.50'),
  totalSeats: z
    .string()
    .trim()
    .min(1, 'Total seats is required')
    .regex(/^\d+$/, 'Use a whole number')
    .refine((value) => Number(value) >= 1, 'Total seats must be at least 1')
    .refine((value) => Number(value) <= MAX_SEATS, `Total seats must be at most ${MAX_SEATS}`),
});
export type EventFormValues = z.infer<typeof eventFormSchema>;

/** Editing never changes seat totals (docs/BLUEPRINT.md D-7): that is what add-seats is for. */
export const eventEditSchema = eventFormSchema.omit({ totalSeats: true });
export type EventEditValues = z.infer<typeof eventEditSchema>;

export const asCategory = (value: string) => value as Category;

export function addSeatsSchema(currentTotal: number) {
  const room = MAX_SEATS - currentTotal;
  return z.object({
    seats: z
      .string()
      .trim()
      .regex(/^\d+$/, 'Use a whole number')
      .refine((value) => Number(value) >= 1, 'Add at least 1 seat')
      .refine((value) => Number(value) <= room, `You can add at most ${room} seats`),
  });
}

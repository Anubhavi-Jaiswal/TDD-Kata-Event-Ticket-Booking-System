import type { Prisma } from '../generated/prisma/client.js';
import { eventRepository } from '../repositories/event.repository.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { buildPaginationMeta, toSkipTake } from '../utils/pagination.js';
import {
  isForeignKeyViolation,
  isRecordNotFound,
  isUniqueViolation,
} from '../utils/prismaErrors.js';
import { toEventResponse } from '../utils/serializers.js';
import {
  MAX_SEATS,
  type CreateEventInput,
  type SearchEventsQuery,
  type UpdateEventInput,
} from '../validators/event.validators.js';

/**
 * Runs a write and translates database outcomes into API errors. The database decides
 * (race-safe): the unique index on eventCode -> 409, a missing row -> 404, and the
 * RESTRICT foreign key from bookings -> 409 (only a delete can trip it).
 */
async function translateWriteErrors<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('Event code already exists');
    if (isRecordNotFound(error)) throw new NotFoundError('Event not found');
    if (isForeignKeyViolation(error)) {
      throw new ConflictError('Cannot delete an event that has bookings');
    }
    throw error;
  }
}

/**
 * Prisma's `contains` becomes SQL `ILIKE '%text%'` WITHOUT escaping, so a user typing
 * "%" would match everything. Escape the LIKE wildcards (and the escape char itself).
 */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

const containsText = (text: string | undefined) =>
  text ? { contains: escapeLike(text), mode: 'insensitive' as const } : undefined;

/**
 * Every filter is optional and all are combined with AND (undefined = no condition).
 * "Upcoming" (starts strictly after now, blueprint D-1) is ALWAYS applied, so a
 * startDate in the past can never bring past events back.
 */
function buildUpcomingWhere(filters: Partial<SearchEventsQuery>): Prisma.EventWhereInput {
  return {
    eventDate: { gt: new Date(), gte: filters.startDate, lte: filters.endDate },
    ticketPrice: { gte: filters.minPrice, lte: filters.maxPrice },
    category: filters.category,
    name: containsText(filters.name),
    venue: containsText(filters.venue),
  };
}

export const eventService = {
  async create(input: CreateEventInput) {
    const event = await translateWriteErrors(() => eventRepository.create(input));
    return toEventResponse(event);
  },

  /** Serves both GET /events (no filters) and GET /events/search (blueprint D-2). */
  async searchUpcoming(query: SearchEventsQuery) {
    const { page, limit, sortBy, sortOrder } = query;
    const { items, totalItems } = await eventRepository.findPage({
      where: buildUpcomingWhere(query),
      orderBy: { [sortBy]: sortOrder },
      ...toSkipTake({ page, limit }),
    });
    return {
      events: items.map(toEventResponse),
      meta: buildPaginationMeta({ page, limit, totalItems }),
    };
  },

  async update(id: string, input: UpdateEventInput) {
    const event = await translateWriteErrors(() => eventRepository.update(id, input));
    return toEventResponse(event);
  },

  /**
   * No "count bookings, then delete": a booking could be created in between. The delete
   * is simply attempted and the RESTRICT foreign key refuses it atomically (blueprint D-6).
   */
  async delete(id: string) {
    await translateWriteErrors(() => eventRepository.delete(id));
    return { id };
  },

  async addSeats(id: string, seats: number) {
    const event = await eventRepository.addSeats(id, seats);
    if (event) return toEventResponse(event);

    // The conditional update matched nothing: say precisely why.
    if (!(await eventRepository.findById(id))) throw new NotFoundError('Event not found');
    throw new ConflictError(`Total seats cannot exceed ${MAX_SEATS}`);
  },

  async getById(id: string) {
    const event = await eventRepository.findById(id);
    if (!event) throw new NotFoundError('Event not found');
    return toEventResponse(event);
  },
};

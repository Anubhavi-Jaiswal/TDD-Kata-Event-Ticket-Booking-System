import type { Prisma } from '../generated/prisma/client.js';
import { eventRepository } from '../repositories/event.repository.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { buildPaginationMeta, toSkipTake } from '../utils/pagination.js';
import { isUniqueViolation } from '../utils/prismaErrors.js';
import { toEventResponse } from '../utils/serializers.js';
import type { CreateEventInput, SearchEventsQuery } from '../validators/event.validators.js';

/** The unique index on eventCode is the source of truth for duplicates (race-safe). */
async function withUniqueCode<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('Event code already exists');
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
    const event = await withUniqueCode(() => eventRepository.create(input));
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

  async getById(id: string) {
    const event = await eventRepository.findById(id);
    if (!event) throw new NotFoundError('Event not found');
    return toEventResponse(event);
  },
};

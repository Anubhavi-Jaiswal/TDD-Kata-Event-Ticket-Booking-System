import { eventRepository } from '../repositories/event.repository.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { buildPaginationMeta, toSkipTake } from '../utils/pagination.js';
import { isUniqueViolation } from '../utils/prismaErrors.js';
import { toEventResponse } from '../utils/serializers.js';
import type { CreateEventInput, ListEventsQuery } from '../validators/event.validators.js';

/** The unique index on eventCode is the source of truth for duplicates (race-safe). */
async function withUniqueCode<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('Event code already exists');
    throw error;
  }
}

export const eventService = {
  async create(input: CreateEventInput) {
    const event = await withUniqueCode(() => eventRepository.create(input));
    return toEventResponse(event);
  },

  /** Upcoming = starts strictly after the server's current time (blueprint D-1). */
  async listUpcoming({ page, limit, sortBy, sortOrder }: ListEventsQuery) {
    const { items, totalItems } = await eventRepository.findPage({
      where: { eventDate: { gt: new Date() } },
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

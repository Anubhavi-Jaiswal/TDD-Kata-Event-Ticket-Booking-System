import { eventRepository } from '../repositories/event.repository.js';
import { ConflictError } from '../utils/errors.js';
import { isUniqueViolation } from '../utils/prismaErrors.js';
import { toEventResponse } from '../utils/serializers.js';
import type { CreateEventInput } from '../validators/event.validators.js';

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
};

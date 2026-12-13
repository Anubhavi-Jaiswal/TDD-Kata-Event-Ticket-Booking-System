import { prisma } from '../config/prisma.js';
import type { CreateEventInput } from '../validators/event.validators.js';

export const eventRepository = {
  create(data: CreateEventInput) {
    return prisma.event.create({ data: { ...data, availableSeats: data.totalSeats } });
  },
};

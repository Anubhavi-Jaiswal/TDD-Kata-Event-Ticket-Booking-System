import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { CreateEventInput, UpdateEventInput } from '../validators/event.validators.js';

export interface FindEventsOptions {
  where: Prisma.EventWhereInput;
  orderBy: Prisma.EventOrderByWithRelationInput;
  skip: number;
  take: number;
}

export const eventRepository = {
  create(data: CreateEventInput) {
    return prisma.event.create({ data: { ...data, availableSeats: data.totalSeats } });
  },

  update(id: string, data: UpdateEventInput) {
    return prisma.event.update({ where: { id }, data });
  },

  delete(id: string) {
    return prisma.event.delete({ where: { id } });
  },

  findById(id: string) {
    return prisma.event.findUnique({ where: { id } });
  },

  /** One page of events plus the total count, read in a single transaction (consistent). */
  async findPage({ where, orderBy, skip, take }: FindEventsOptions) {
    const [items, totalItems] = await prisma.$transaction([
      // `id` as a tie-breaker gives a total order, so rows never repeat or vanish
      // between pages when several events share the same sort value.
      prisma.event.findMany({ where, orderBy: [orderBy, { id: 'asc' }], skip, take }),
      prisma.event.count({ where }),
    ]);
    return { items, totalItems };
  },
};

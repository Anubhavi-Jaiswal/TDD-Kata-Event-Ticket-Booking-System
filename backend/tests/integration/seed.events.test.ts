import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { demoEvents, seedEvents } from '../../prisma/seedEvents.js';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('seedEvents', () => {
  it('creates every demo event, all upcoming', async () => {
    await seedEvents();

    const events = await prisma.event.findMany();
    expect(events).toHaveLength(demoEvents().length);
    expect(events.every((e) => e.eventDate.getTime() > Date.now())).toBe(true);
  });

  it('covers several categories and includes a sold-out event for UI testing', async () => {
    await seedEvents();

    const categories = await prisma.event.groupBy({ by: ['category'] });
    expect(categories.length).toBeGreaterThanOrEqual(5);
    expect(await prisma.event.count({ where: { availableSeats: 0 } })).toBeGreaterThanOrEqual(1);
  });

  it('is idempotent and never overwrites seat counts that bookings have changed', async () => {
    await seedEvents();
    const [first] = demoEvents();
    await prisma.event.update({
      where: { eventCode: first!.eventCode },
      data: { availableSeats: { decrement: 3 } },
    });

    await seedEvents();

    expect(await prisma.event.count()).toBe(demoEvents().length);
    const after = await prisma.event.findUniqueOrThrow({ where: { eventCode: first!.eventCode } });
    expect(after.availableSeats).toBe(first!.availableSeats - 3);
  });
});

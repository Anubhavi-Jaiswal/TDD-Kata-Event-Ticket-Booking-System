/**
 * These tests bypass the API on purpose: they prove the DATABASE enforces the core
 * invariants, so even a bug in a service cannot oversell seats or corrupt prices.
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import { resetDatabase } from '../setup/db.js';

const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

function eventData(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: 'JAZZ-001',
    name: 'Jazz Night',
    venue: 'Blue Note',
    category: 'MUSIC' as const,
    description: 'An evening of live jazz',
    eventDate: future,
    ticketPrice: '19.99',
    totalSeats: 100,
    availableSeats: 100,
    ...overrides,
  };
}

async function createUser(email = 'user@example.com') {
  return prisma.user.create({
    data: { name: 'Test User', email, passwordHash: 'not-a-real-hash' },
  });
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('users table', () => {
  it('defaults role to USER', async () => {
    const user = await createUser();
    expect(user.role).toBe('USER');
  });

  it('rejects duplicate emails', async () => {
    await createUser('dup@example.com');
    await expect(createUser('dup@example.com')).rejects.toThrow(/Unique constraint/i);
  });
});

describe('events table', () => {
  it('stores ticket prices exactly as decimals', async () => {
    const event = await prisma.event.create({ data: eventData({ ticketPrice: '0.10' }) });
    expect(event.ticketPrice.toFixed(2)).toBe('0.10');
  });

  it('rejects duplicate event codes', async () => {
    await prisma.event.create({ data: eventData() });
    await expect(prisma.event.create({ data: eventData() })).rejects.toThrow(/Unique constraint/i);
  });

  it('rejects negative available seats', async () => {
    await expect(prisma.event.create({ data: eventData({ availableSeats: -1 }) })).rejects.toThrow(
      /events_available_seats_range/,
    );
  });

  it('rejects available seats greater than total seats', async () => {
    await expect(
      prisma.event.create({ data: eventData({ totalSeats: 10, availableSeats: 11 }) }),
    ).rejects.toThrow(/events_available_seats_range/);
  });

  it('rejects zero total seats', async () => {
    await expect(
      prisma.event.create({ data: eventData({ totalSeats: 0, availableSeats: 0 }) }),
    ).rejects.toThrow(/events_total_seats_positive/);
  });

  it('rejects a negative ticket price', async () => {
    await expect(
      prisma.event.create({ data: eventData({ ticketPrice: '-1.00' }) }),
    ).rejects.toThrow(/events_ticket_price_nonnegative/);
  });

  it('blocks an UPDATE that would drive available seats below zero', async () => {
    const event = await prisma.event.create({ data: eventData({ availableSeats: 2 }) });
    await expect(
      prisma.event.update({ where: { id: event.id }, data: { availableSeats: { decrement: 3 } } }),
    ).rejects.toThrow(/events_available_seats_range/);
  });
});

describe('bookings table', () => {
  async function setup() {
    const user = await createUser();
    const event = await prisma.event.create({ data: eventData() });
    return { user, event };
  }

  it('defaults status to CONFIRMED and accepts an exact total', async () => {
    const { user, event } = await setup();
    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        ticketPriceAtBooking: '19.99',
        totalPrice: '59.97',
      },
    });
    expect(booking.status).toBe('CONFIRMED');
    expect(booking.totalPrice.toFixed(2)).toBe('59.97');
  });

  it('rejects zero tickets', async () => {
    const { user, event } = await setup();
    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 0,
          ticketPriceAtBooking: '19.99',
          totalPrice: '0.00',
        },
      }),
    ).rejects.toThrow(/bookings_tickets_positive/);
  });

  it('rejects a total that does not equal tickets x price', async () => {
    const { user, event } = await setup();
    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 3,
          ticketPriceAtBooking: '19.99',
          totalPrice: '59.96',
        },
      }),
    ).rejects.toThrow(/bookings_total_price_matches/);
  });

  it('prevents deleting an event that has bookings (FK restrict)', async () => {
    const { user, event } = await setup();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        ticketPriceAtBooking: '19.99',
        totalPrice: '19.99',
      },
    });

    await expect(prisma.event.delete({ where: { id: event.id } })).rejects.toThrow();
    expect(await prisma.event.count()).toBe(1);
  });
});

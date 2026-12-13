import { prisma } from '../src/config/prisma.js';
import type { Prisma } from '../src/generated/prisma/client.js';

/** `days` from today at 14:00 UTC (19:30 IST), so demo events are always in the future. */
function upcoming(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(14, 0, 0, 0);
  return date;
}

type DemoEvent = Prisma.EventCreateInput & { availableSeats: number };

/** Built on each call so dates are relative to "now" whenever the seed runs. */
export function demoEvents(): DemoEvent[] {
  return [
    {
      eventCode: 'JAZZ-NIGHT-01',
      name: 'Midnight Jazz at the Blue Lotus',
      venue: 'Blue Lotus Club, Mumbai',
      category: 'MUSIC',
      description:
        'An intimate evening of live jazz standards and modern improvisation with a five-piece band.',
      eventDate: upcoming(6),
      ticketPrice: '1499.00',
      totalSeats: 120,
      availableSeats: 120,
    },
    {
      eventCode: 'INDIE-FEST-26',
      name: 'Monsoon Indie Festival',
      venue: 'Jawaharlal Nehru Stadium Grounds, Delhi',
      category: 'FESTIVAL',
      description:
        'Two stages, fourteen independent bands and a food-truck alley. Gates open at 3 PM.',
      eventDate: upcoming(21),
      ticketPrice: '2499.00',
      totalSeats: 5000,
      availableSeats: 5000,
    },
    {
      eventCode: 'DEVCONF-2027',
      name: 'DevConf India 2027',
      venue: 'Bangalore International Exhibition Centre',
      category: 'CONFERENCE',
      description:
        'A full-day conference on web platforms, databases and developer tooling, with hands-on labs.',
      eventDate: upcoming(35),
      ticketPrice: '3999.00',
      totalSeats: 800,
      availableSeats: 800,
    },
    {
      eventCode: 'IPL-EXH-01',
      name: 'Charity Cricket Exhibition Match',
      venue: 'Wankhede Stadium, Mumbai',
      category: 'SPORTS',
      description: 'Retired legends versus rising stars in a 20-over exhibition match for charity.',
      eventDate: upcoming(12),
      ticketPrice: '799.00',
      totalSeats: 2000,
      availableSeats: 2000,
    },
    {
      eventCode: 'HAMLET-PRT',
      name: 'Hamlet — A Modern Retelling',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'THEATRE',
      description:
        "Shakespeare's tragedy reimagined in a contemporary corporate setting. Runtime 2h 40m.",
      eventDate: upcoming(9),
      ticketPrice: '650.00',
      totalSeats: 200,
      availableSeats: 0, // sold out: exercises the "Sold out" UI state
    },
    {
      eventCode: 'STANDUP-LOL',
      name: 'Laugh Riot: Stand-up Saturday',
      venue: 'The Comedy Store, Pune',
      category: 'COMEDY',
      description: 'Five comics, one mic and absolutely no topic off-limits. 18+ only.',
      eventDate: upcoming(4),
      ticketPrice: '499.00',
      totalSeats: 150,
      availableSeats: 7, // almost sold out: exercises the "few seats left" UI state
    },
    {
      eventCode: 'POTTERY-101',
      name: 'Wheel Pottery for Beginners',
      venue: 'Clay Collective Studio, Bengaluru',
      category: 'WORKSHOP',
      description: 'A three-hour hands-on workshop. All materials and firing included.',
      eventDate: upcoming(15),
      ticketPrice: '1800.00',
      totalSeats: 12,
      availableSeats: 12,
    },
    {
      eventCode: 'SYMPHONY-27',
      name: 'Symphony Under the Stars',
      venue: 'Mehboob Studio Lawns, Mumbai',
      category: 'MUSIC',
      description: 'The city orchestra performs Dvořák and Tchaikovsky in an open-air concert.',
      eventDate: upcoming(28),
      ticketPrice: '1200.50',
      totalSeats: 600,
      availableSeats: 600,
    },
    {
      eventCode: 'DATA-SUMMIT',
      name: 'Data & AI Summit',
      venue: 'HICC, Hyderabad',
      category: 'CONFERENCE',
      description:
        'Talks and panels on data engineering, analytics and responsible AI in production.',
      eventDate: upcoming(48),
      ticketPrice: '0.00',
      totalSeats: 300,
      availableSeats: 300,
    },
    {
      eventCode: 'MARATHON-27',
      name: 'City Half Marathon',
      venue: 'Marine Drive, Mumbai',
      category: 'SPORTS',
      description:
        '21.1 km route along the seafront. Bib, timing chip and finisher medal included.',
      eventDate: upcoming(55),
      ticketPrice: '1100.00',
      totalSeats: 3000,
      availableSeats: 3000,
    },
    {
      eventCode: 'FOOD-FEST-01',
      name: 'Street Food Carnival',
      venue: 'Phoenix Marketcity Grounds, Chennai',
      category: 'FESTIVAL',
      description: 'Sixty stalls of regional street food, live music and cooking demos.',
      eventDate: upcoming(18),
      ticketPrice: '299.00',
      totalSeats: 4000,
      availableSeats: 4000,
    },
    {
      eventCode: 'PHOTO-WALK',
      name: 'Heritage Photo Walk',
      venue: 'Fort Kochi, Kerala',
      category: 'OTHER',
      description:
        'A guided two-hour photography walk through colonial-era streets at golden hour.',
      eventDate: upcoming(11),
      ticketPrice: '350.00',
      totalSeats: 25,
      availableSeats: 25,
    },
  ];
}

/**
 * Inserts any demo event that does not exist yet (matched by eventCode). Existing events
 * are left untouched, so re-running the seed never resets seats that bookings changed.
 */
export async function seedEvents() {
  for (const event of demoEvents()) {
    await prisma.event.upsert({ where: { eventCode: event.eventCode }, create: event, update: {} });
  }
  return demoEvents().length;
}

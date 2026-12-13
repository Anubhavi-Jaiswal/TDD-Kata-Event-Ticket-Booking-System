export type SeatTone = 'danger' | 'warning' | 'success';

/**
 * How to describe availability: sold out, nearly gone (the last 10%, or the last 5 for
 * small events), or plenty.
 */
export function seatStatus(available: number, total: number): { label: string; tone: SeatTone } {
  if (available <= 0) return { label: 'Sold out', tone: 'danger' };
  if (available <= Math.max(5, Math.ceil(total * 0.1))) {
    return { label: `Only ${available} left`, tone: 'warning' };
  }
  return { label: `${available} ${available === 1 ? 'seat' : 'seats'} left`, tone: 'success' };
}

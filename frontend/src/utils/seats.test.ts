import { seatStatus } from './seats.ts';

describe('seatStatus', () => {
  it('is sold out at zero (or below, defensively)', () => {
    expect(seatStatus(0, 100)).toEqual({ label: 'Sold out', tone: 'danger' });
    expect(seatStatus(-1, 100)).toEqual({ label: 'Sold out', tone: 'danger' });
  });

  it('warns in the last 10% for large events', () => {
    expect(seatStatus(20, 200)).toEqual({ label: 'Only 20 left', tone: 'warning' });
    expect(seatStatus(21, 200)).toEqual({ label: '21 seats left', tone: 'success' });
  });

  it('warns in the last 5 seats for small events', () => {
    expect(seatStatus(5, 20)).toEqual({ label: 'Only 5 left', tone: 'warning' });
    expect(seatStatus(6, 20)).toEqual({ label: '6 seats left', tone: 'success' });
    expect(seatStatus(1, 20)).toEqual({ label: 'Only 1 left', tone: 'warning' });
  });

  it('rounds the 10% threshold up', () => {
    // 10% of 155 is 15.5 -> 16
    expect(seatStatus(16, 155).tone).toBe('warning');
    expect(seatStatus(17, 155).tone).toBe('success');
  });
});

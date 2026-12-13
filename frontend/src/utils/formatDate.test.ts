// Tests run with TZ=Asia/Kolkata (UTC+05:30), pinned in vite.config.ts, so results are stable.
import {
  dateStub,
  formatEventDate,
  fromDateTimeLocalValue,
  hasStarted,
  toDateTimeLocalValue,
} from './formatDate.ts';

const EVENT = '2027-03-14T14:00:00.000Z'; // 19:30 in India

describe('formatEventDate', () => {
  it('shows the date and time in the viewer’s time zone', () => {
    // Punctuation comes from the runtime's ICU data, so assert the parts, not exact commas.
    const text = formatEventDate(EVENT);
    expect(text).toMatch(/^Sun, 14 Mar,? 2027 · 7:30 pm$/);
  });
});

describe('dateStub', () => {
  it('splits a date into the parts of the ticket-stub block', () => {
    expect(dateStub(EVENT)).toEqual({ month: 'Mar', day: '14', weekday: 'Sun' });
  });

  it('uses the local calendar day, not the UTC one', () => {
    // 20:00 UTC on the 14th is already 01:30 on the 15th in India.
    expect(dateStub('2027-03-14T20:00:00.000Z').day).toBe('15');
  });
});

describe('hasStarted', () => {
  const now = new Date('2027-03-14T14:00:00.000Z');

  it('is false before the start time and true from it onwards', () => {
    expect(hasStarted('2027-03-14T14:00:01.000Z', now)).toBe(false);
    expect(hasStarted('2027-03-14T14:00:00.000Z', now)).toBe(true);
    expect(hasStarted('2027-03-14T13:59:59.000Z', now)).toBe(true);
  });
});

describe('datetime-local conversion (admin event form)', () => {
  it('turns an API instant into a local input value', () => {
    expect(toDateTimeLocalValue(EVENT)).toBe('2027-03-14T19:30');
  });

  it('turns a local input value into a UTC ISO instant the API accepts', () => {
    expect(fromDateTimeLocalValue('2027-03-14T19:30')).toBe(EVENT);
  });

  it('round-trips', () => {
    expect(fromDateTimeLocalValue(toDateTimeLocalValue(EVENT))).toBe(EVENT);
  });
});

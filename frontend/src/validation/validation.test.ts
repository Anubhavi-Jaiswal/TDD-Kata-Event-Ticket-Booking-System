import { loginSchema, registerSchema } from './auth.ts';
import { addSeatsSchema, eventEditSchema, eventFormSchema } from './event.ts';

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : result.error!.issues[0]!.message;

describe('auth schemas', () => {
  const valid = { name: 'Alice', email: 'alice@example.com', password: 'secret123' };

  it('trims name and email', () => {
    expect(
      registerSchema.parse({ ...valid, name: '  Alice ', email: ' alice@example.com ' }),
    ).toMatchObject({
      name: 'Alice',
      email: 'alice@example.com',
    });
  });

  it('measures the 72-byte bcrypt limit in bytes, not characters', () => {
    const emoji = '😀'.repeat(18); // 18 characters, 72 bytes
    expect(registerSchema.safeParse({ ...valid, password: `${emoji}` }).success).toBe(false); // no letter/digit
    expect(registerSchema.safeParse({ ...valid, password: `a1${'😀'.repeat(17)}` }).success).toBe(
      true,
    ); // 70 bytes
    expect(
      firstMessage(registerSchema.safeParse({ ...valid, password: `a1${'😀'.repeat(18)}` })),
    ).toBe('Password is too long'); // 74 bytes
    expect(emoji.length).toBe(36); // UTF-16 length is misleading, which is why bytes are counted
  });

  it('login only requires a non-empty password (no strength rules for existing accounts)', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
  });
});

describe('event schemas', () => {
  const valid = {
    eventCode: 'jazz-01',
    name: 'Jazz',
    venue: 'Hall',
    category: 'MUSIC',
    description: 'Live',
    eventDate: '2030-01-01T19:00',
    ticketPrice: '0',
    totalSeats: '100000',
  };

  it('accepts a free event, lowercase code and the maximum capacity', () => {
    expect(eventFormSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['ticketPrice', '0.5', true],
    ['ticketPrice', '12.34', true],
    ['ticketPrice', '1.234', false],
    ['ticketPrice', '-1', false],
    ['ticketPrice', '1e3', false],
    ['ticketPrice', '123456789', false],
    ['totalSeats', '100001', false],
    ['totalSeats', '1.5', false],
    ['eventCode', 'AB', false],
    ['eventCode', 'A'.repeat(21), false],
    ['eventCode', 'JAZZ 01', false],
    ['category', 'PARTY', false],
    ['eventDate', 'not a date', false],
  ])('%s = %s -> valid: %s', (field, value, ok) => {
    expect(eventFormSchema.safeParse({ ...valid, [field]: value }).success).toBe(ok);
  });

  it('edit schema ignores total seats', () => {
    const { totalSeats: _omit, ...withoutSeats } = valid;
    expect(eventEditSchema.safeParse(withoutSeats).success).toBe(true);
  });

  it('add seats is capped by the room left under 100000', () => {
    expect(addSeatsSchema(99_990).safeParse({ seats: '10' }).success).toBe(true);
    expect(firstMessage(addSeatsSchema(99_990).safeParse({ seats: '11' }))).toBe(
      'You can add at most 10 seats',
    );
    expect(firstMessage(addSeatsSchema(100).safeParse({ seats: '2.5' }))).toBe(
      'Use a whole number',
    );
  });
});

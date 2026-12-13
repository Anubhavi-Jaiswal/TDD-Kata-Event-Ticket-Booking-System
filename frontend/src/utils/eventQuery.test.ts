import {
  EMPTY_FILTERS,
  hasFilters,
  parseEventQuery,
  toApiParams,
  toSearchParams,
  validateFilters,
  type EventQuery,
} from './eventQuery.ts';

const parse = (qs: string) => parseEventQuery(new URLSearchParams(qs));
const DEFAULT: EventQuery = { ...EMPTY_FILTERS, sort: 'date', page: 1 };

describe('parseEventQuery', () => {
  it('gives the default query for an empty URL', () => {
    expect(parse('')).toEqual(DEFAULT);
  });

  it('reads every supported value, trimming text', () => {
    expect(
      parse(
        'name=%20jazz%20&venue=river&category=MUSIC&from=2027-03-01&to=2027-03-31&minPrice=100&maxPrice=900&sort=price-desc&page=3',
      ),
    ).toEqual({
      name: 'jazz',
      venue: 'river',
      category: 'MUSIC',
      from: '2027-03-01',
      to: '2027-03-31',
      minPrice: '100',
      maxPrice: '900',
      sort: 'price-desc',
      page: 3,
    });
  });

  it.each([
    ['page=abc', { page: 1 }],
    ['page=-2', { page: 1 }],
    ['page=0', { page: 1 }],
    ['page=2.5', { page: 1 }],
    ['category=PARTY', { category: '' }],
    ['category=music', { category: '' }],
    ['sort=random', { sort: 'date' }],
    ['sort=constructor', { sort: 'date' }],
    ['from=next-week', { from: '' }],
    ['to=2027/03/01', { to: '' }],
  ])('ignores the malformed value in %s', (qs, expected) => {
    expect(parse(qs)).toEqual({ ...DEFAULT, ...expected });
  });
});

describe('toSearchParams', () => {
  it('keeps the URL empty for the default query', () => {
    expect(toSearchParams(DEFAULT).toString()).toBe('');
  });

  it('round-trips through parseEventQuery', () => {
    const query: EventQuery = {
      ...DEFAULT,
      name: 'jazz & blues',
      category: 'COMEDY',
      from: '2027-01-01',
      sort: 'name',
      page: 4,
    };
    expect(parseEventQuery(toSearchParams(query))).toEqual(query);
  });
});

describe('hasFilters', () => {
  it('is false for no filters and true for any single one', () => {
    expect(hasFilters(EMPTY_FILTERS)).toBe(false);
    for (const key of Object.keys(EMPTY_FILTERS) as Array<keyof typeof EMPTY_FILTERS>) {
      expect(hasFilters({ ...EMPTY_FILTERS, [key]: 'x' }), key).toBe(true);
    }
  });
});

describe('toApiParams', () => {
  it('sends paging and sorting, and leaves unset filters undefined', () => {
    expect(toApiParams({ ...DEFAULT, sort: 'price-asc', page: 2 })).toEqual({
      page: 2,
      limit: 12,
      sortBy: 'ticketPrice',
      sortOrder: 'asc',
      name: undefined,
      venue: undefined,
      category: undefined,
      startDate: undefined,
      endDate: undefined,
      minPrice: undefined,
      maxPrice: undefined,
    });
  });

  it('makes a one-day range cover that whole local day (tests run at UTC+05:30)', () => {
    const params = toApiParams({ ...DEFAULT, from: '2027-03-01', to: '2027-03-01' });
    expect(params.startDate).toBe('2027-02-28T18:30:00.000Z');
    expect(params.endDate).toBe('2027-03-01T18:29:59.999Z');
  });
});

describe('validateFilters', () => {
  it('accepts empty filters, equal prices and a same-day range', () => {
    expect(validateFilters(EMPTY_FILTERS)).toEqual({});
    expect(
      validateFilters({
        ...EMPTY_FILTERS,
        minPrice: '500',
        maxPrice: '500',
        from: '2027-03-01',
        to: '2027-03-01',
      }),
    ).toEqual({});
  });

  it('rejects negative prices', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '-1', maxPrice: '-5' })).toMatchObject({
      minPrice: 'Price cannot be negative',
    });
    expect(validateFilters({ ...EMPTY_FILTERS, maxPrice: '-5' })).toEqual({
      maxPrice: 'Price cannot be negative',
    });
  });

  it('compares prices as numbers, not text ("90" < "500")', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '90', maxPrice: '500' })).toEqual({});
  });
});

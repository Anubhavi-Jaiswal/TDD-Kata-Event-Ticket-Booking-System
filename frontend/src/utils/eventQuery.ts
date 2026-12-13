import type { SearchParams, SortBy } from '../api/events.ts';
import { CATEGORIES, type Category } from '../types/api.ts';

export const PAGE_SIZE = 12;

export const SORT_OPTIONS = {
  date: { label: 'Soonest first', sortBy: 'eventDate', sortOrder: 'asc' },
  'price-asc': { label: 'Price: low to high', sortBy: 'ticketPrice', sortOrder: 'asc' },
  'price-desc': { label: 'Price: high to low', sortBy: 'ticketPrice', sortOrder: 'desc' },
  name: { label: 'Name: A to Z', sortBy: 'name', sortOrder: 'asc' },
} as const satisfies Record<string, { label: string; sortBy: SortBy; sortOrder: 'asc' | 'desc' }>;
export type SortKey = keyof typeof SORT_OPTIONS;

/** What the user asked for, exactly as kept in the URL (dates are YYYY-MM-DD). */
export interface EventFilters {
  name: string;
  venue: string;
  category: Category | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export interface EventQuery extends EventFilters {
  sort: SortKey;
  page: number;
}

export const EMPTY_FILTERS: EventFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

const FILTER_KEYS = Object.keys(EMPTY_FILTERS) as Array<keyof EventFilters>;

/** Reads the query from the URL, ignoring anything malformed rather than failing. */
export function parseEventQuery(params: URLSearchParams): EventQuery {
  const text = (key: string) => params.get(key)?.trim() ?? '';
  const category = text('category');
  const sort = text('sort');
  const page = Number(text('page'));
  return {
    name: text('name'),
    venue: text('venue'),
    category: (CATEGORIES as readonly string[]).includes(category) ? (category as Category) : '',
    from: /^\d{4}-\d{2}-\d{2}$/.test(text('from')) ? text('from') : '',
    to: /^\d{4}-\d{2}-\d{2}$/.test(text('to')) ? text('to') : '',
    minPrice: text('minPrice'),
    maxPrice: text('maxPrice'),
    // Object.hasOwn, not `in`: `in` also accepts inherited names such as "constructor".
    sort: Object.hasOwn(SORT_OPTIONS, sort) ? (sort as SortKey) : 'date',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The URL for a query: only non-default values, so plain "/" means "everything". */
export function toSearchParams(query: EventQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) if (query[key]) params.set(key, query[key]);
  if (query.sort !== 'date') params.set('sort', query.sort);
  if (query.page > 1) params.set('page', String(query.page));
  return params;
}

export function hasFilters(filters: EventFilters): boolean {
  return FILTER_KEYS.some((key) => filters[key] !== '');
}

/** API parameters. A date range covers whole local days: from 00:00 to 23:59:59.999. */
export function toApiParams(query: EventQuery): SearchParams {
  const { sortBy, sortOrder } = SORT_OPTIONS[query.sort];
  return {
    page: query.page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
    name: query.name || undefined,
    venue: query.venue || undefined,
    category: query.category || undefined,
    startDate: query.from ? new Date(`${query.from}T00:00:00`).toISOString() : undefined,
    endDate: query.to ? new Date(`${query.to}T23:59:59.999`).toISOString() : undefined,
    minPrice: query.minPrice || undefined,
    maxPrice: query.maxPrice || undefined,
  };
}

/** The cross-field checks the server also makes, so the user hears about them first. */
export function validateFilters(
  filters: EventFilters,
): Partial<Record<keyof EventFilters, string>> {
  const errors: Partial<Record<keyof EventFilters, string>> = {};
  if (filters.minPrice && Number(filters.minPrice) < 0)
    errors.minPrice = 'Price cannot be negative';
  if (filters.maxPrice && Number(filters.maxPrice) < 0)
    errors.maxPrice = 'Price cannot be negative';
  if (filters.minPrice && filters.maxPrice && Number(filters.maxPrice) < Number(filters.minPrice)) {
    errors.maxPrice = 'Max price must be at least the min price';
  }
  if (filters.from && filters.to && filters.to < filters.from) {
    errors.to = 'End date must be on or after the start date';
  }
  return errors;
}

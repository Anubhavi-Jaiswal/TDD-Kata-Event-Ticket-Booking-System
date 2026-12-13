import type { Booking, Category, Event, Page } from '../types/api.ts';
import { apiClient, segment } from './client.ts';

export type SortBy = 'eventDate' | 'ticketPrice' | 'name' | 'createdAt';

export interface ListParams {
  page?: number;
  limit?: number;
  sortBy?: SortBy;
  sortOrder?: 'asc' | 'desc';
}

export interface SearchParams extends ListParams {
  name?: string;
  venue?: string;
  category?: Category;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  description: string;
  eventDate: string;
  ticketPrice: string;
  totalSeats: number;
}

export type EventUpdate = Partial<Omit<EventInput, 'totalSeats'>>;

/** Drops empty filters so the URL only carries what the user actually set. */
function compact<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  ) as Partial<T>;
}

async function getPage(url: string, params: object): Promise<Page<Event>> {
  const res = await apiClient.get(url, { params: compact(params) });
  return { items: res.data.data, meta: res.data.meta };
}

export const eventsApi = {
  list: (params: ListParams = {}) => getPage('/events', params),
  search: (params: SearchParams = {}) => getPage('/events/search', params),

  async get(id: string): Promise<Event> {
    return (await apiClient.get(`/events/${segment(id)}`)).data.data;
  },
  async create(input: EventInput): Promise<Event> {
    return (await apiClient.post('/events', input)).data.data;
  },
  async update(id: string, changes: EventUpdate): Promise<Event> {
    return (await apiClient.put(`/events/${segment(id)}`, changes)).data.data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/events/${segment(id)}`);
  },
  async addSeats(id: string, seats: number): Promise<Event> {
    return (await apiClient.post(`/events/${segment(id)}/add-seats`, { seats })).data.data;
  },
  async book(id: string, tickets: number): Promise<Booking> {
    return (await apiClient.post(`/events/${segment(id)}/book`, { tickets })).data.data;
  },
};

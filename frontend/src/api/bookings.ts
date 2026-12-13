import type { Booking } from '../types/api.ts';
import { apiClient, segment } from './client.ts';

export const bookingsApi = {
  async mine(): Promise<Booking[]> {
    return (await apiClient.get('/bookings/me')).data.data;
  },
  async cancel(id: string): Promise<Booking> {
    return (await apiClient.post(`/bookings/${segment(id)}/cancel`)).data.data;
  },
};

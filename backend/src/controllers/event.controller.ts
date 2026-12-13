import type { Request, Response } from 'express';
import { eventService } from '../services/event.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { SearchEventsQuery } from '../validators/event.validators.js';

export const eventController = {
  async create(req: Request, res: Response) {
    const event = await eventService.create(req.body);
    sendSuccess(res, { status: 201, message: 'Event created', data: event });
  },

  /** Handles both list and search: validate() has already parsed req.query. */
  async search(req: Request, res: Response) {
    const { events, meta } = await eventService.searchUpcoming(
      req.query as unknown as SearchEventsQuery,
    );
    sendSuccess(res, { message: 'Events retrieved', data: events, meta });
  },

  async update(req: Request, res: Response) {
    const event = await eventService.update(req.params.id as string, req.body);
    sendSuccess(res, { message: 'Event updated', data: event });
  },

  async delete(req: Request, res: Response) {
    const result = await eventService.delete(req.params.id as string);
    sendSuccess(res, { message: 'Event deleted', data: result });
  },

  async addSeats(req: Request, res: Response) {
    const event = await eventService.addSeats(req.params.id as string, req.body.seats);
    sendSuccess(res, { message: 'Seats added', data: event });
  },

  async getById(req: Request, res: Response) {
    const event = await eventService.getById(req.params.id as string);
    sendSuccess(res, { message: 'Event retrieved', data: event });
  },
};

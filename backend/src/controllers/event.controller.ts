import type { Request, Response } from 'express';
import { eventService } from '../services/event.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { ListEventsQuery } from '../validators/event.validators.js';

export const eventController = {
  async create(req: Request, res: Response) {
    const event = await eventService.create(req.body);
    sendSuccess(res, { status: 201, message: 'Event created', data: event });
  },

  async list(req: Request, res: Response) {
    const { events, meta } = await eventService.listUpcoming(
      req.query as unknown as ListEventsQuery,
    );
    sendSuccess(res, { message: 'Events retrieved', data: events, meta });
  },

  async getById(req: Request, res: Response) {
    const event = await eventService.getById(req.params.id as string);
    sendSuccess(res, { message: 'Event retrieved', data: event });
  },
};

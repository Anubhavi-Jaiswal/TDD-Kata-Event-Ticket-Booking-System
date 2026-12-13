import type { Request, Response } from 'express';
import { eventService } from '../services/event.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const eventController = {
  async create(req: Request, res: Response) {
    const event = await eventService.create(req.body);
    sendSuccess(res, { status: 201, message: 'Event created', data: event });
  },
};

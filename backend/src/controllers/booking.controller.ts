import type { Request, Response } from 'express';
import { currentUser } from '../middleware/authenticate.js';
import { bookingService } from '../services/booking.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const bookingController = {
  async book(req: Request, res: Response) {
    const booking = await bookingService.book(
      currentUser(req).id,
      req.params.id as string,
      req.body.tickets,
    );
    sendSuccess(res, { status: 201, message: 'Booking confirmed', data: booking });
  },

  async listMine(req: Request, res: Response) {
    const bookings = await bookingService.listForUser(currentUser(req).id);
    sendSuccess(res, { message: 'Bookings retrieved', data: bookings });
  },

  async cancel(req: Request, res: Response) {
    const booking = await bookingService.cancel(currentUser(req).id, req.params.id as string);
    sendSuccess(res, { message: 'Booking cancelled', data: booking });
  },
};

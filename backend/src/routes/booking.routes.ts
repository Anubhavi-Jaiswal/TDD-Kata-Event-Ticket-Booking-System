import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller.js';
import { authenticate } from '../middleware/authenticate.js';

export const bookingRouter = Router();

// Every booking route requires a logged-in user.
bookingRouter.use(authenticate);

bookingRouter.get('/me', bookingController.listMine);

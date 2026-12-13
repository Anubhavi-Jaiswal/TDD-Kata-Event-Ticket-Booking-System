import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { bookingIdParamSchema } from '../validators/booking.validators.js';

export const bookingRouter = Router();

// Every booking route requires a logged-in user.
bookingRouter.use(authenticate);

bookingRouter.get('/me', bookingController.listMine);
bookingRouter.post(
  '/:id/cancel',
  validate({ params: bookingIdParamSchema }),
  bookingController.cancel,
);

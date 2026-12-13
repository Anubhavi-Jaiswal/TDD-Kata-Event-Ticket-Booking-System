import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller.js';
import { eventController } from '../controllers/event.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validators.js';
import { bookTicketsSchema } from '../validators/booking.validators.js';

export const eventRouter = Router();

// Auth runs before validation: an anonymous caller gets 401, not details about the body.
const adminOnly = [authenticate, authorize('ADMIN')];

eventRouter.get('/', validate({ query: listEventsQuerySchema }), eventController.search);
// Must be registered BEFORE '/:id', otherwise "search" is treated as an event id.
eventRouter.get('/search', validate({ query: searchEventsQuerySchema }), eventController.search);
eventRouter.get('/:id', validate({ params: eventIdParamSchema }), eventController.getById);

eventRouter.post('/', ...adminOnly, validate({ body: createEventSchema }), eventController.create);
eventRouter.put(
  '/:id',
  ...adminOnly,
  validate({ params: eventIdParamSchema, body: updateEventSchema }),
  eventController.update,
);
eventRouter.delete(
  '/:id',
  ...adminOnly,
  validate({ params: eventIdParamSchema }),
  eventController.delete,
);
eventRouter.post(
  '/:id/add-seats',
  ...adminOnly,
  validate({ params: eventIdParamSchema, body: addSeatsSchema }),
  eventController.addSeats,
);

// Any authenticated user (USER or ADMIN) may book (blueprint D-11).
eventRouter.post(
  '/:id/book',
  authenticate,
  validate({ params: eventIdParamSchema, body: bookTicketsSchema }),
  bookingController.book,
);

import { Router } from 'express';
import { eventController } from '../controllers/event.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { createEventSchema } from '../validators/event.validators.js';

export const eventRouter = Router();

// Auth runs before validation: an anonymous caller gets 401, not details about the body.
const adminOnly = [authenticate, authorize('ADMIN')];

eventRouter.post('/', ...adminOnly, validate({ body: createEventSchema }), eventController.create);

import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import { authRouter } from './auth.routes.js';
import { bookingRouter } from './booking.routes.js';
import { docsRouter } from './docs.routes.js';
import { eventRouter } from './event.routes.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use('/bookings', bookingRouter);
apiRouter.use('/docs', docsRouter);

apiRouter.get('/health', (_req, res) => {
  sendSuccess(res, { message: 'OK', data: { status: 'ok' } });
});

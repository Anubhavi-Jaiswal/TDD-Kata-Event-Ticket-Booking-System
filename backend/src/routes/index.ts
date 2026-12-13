import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import { authRouter } from './auth.routes.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);

apiRouter.get('/health', (_req, res) => {
  sendSuccess(res, { message: 'OK', data: { status: 'ok' } });
});

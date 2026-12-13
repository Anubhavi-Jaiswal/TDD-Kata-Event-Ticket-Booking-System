import type { Request, Response } from 'express';
import { currentUser } from '../middleware/authenticate.js';
import { authService } from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const authController = {
  async register(req: Request, res: Response) {
    const result = await authService.register(req.body);
    sendSuccess(res, { status: 201, message: 'Registration successful', data: result });
  },

  async login(req: Request, res: Response) {
    const result = await authService.login(req.body);
    sendSuccess(res, { message: 'Login successful', data: result });
  },

  async me(req: Request, res: Response) {
    const user = await authService.getCurrentUser(currentUser(req).id);
    sendSuccess(res, { message: 'Current user', data: { user } });
  },
};

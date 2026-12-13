import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { registerSchema } from '../validators/auth.validators.js';

export const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), authController.register);

import type { TokenSubject } from '../utils/jwt.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware on protected routes. */
      user?: TokenSubject;
    }
  }
}

export {};

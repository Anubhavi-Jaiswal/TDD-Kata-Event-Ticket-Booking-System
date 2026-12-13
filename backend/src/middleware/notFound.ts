import type { Request } from 'express';
import { NotFoundError } from '../utils/errors.js';

/** Registered after all routes: anything that reaches it matched no route. */
export function notFound(req: Request) {
  throw new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`);
}

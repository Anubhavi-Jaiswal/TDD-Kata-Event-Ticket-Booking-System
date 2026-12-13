import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../utils/errors.js';
import { verifyToken, type TokenSubject } from '../utils/jwt.js';

/**
 * Requires `Authorization: Bearer <jwt>` and attaches `req.user = { id, role }`.
 * Stateless: it trusts the signed token and does not query the database.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const [scheme, token] = header?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) throw new UnauthorizedError('Authentication required');

  req.user = verifyToken(token);
  next();
}

/** For handlers behind `authenticate`: returns req.user, which is then guaranteed. */
export function currentUser(req: Request): TokenSubject {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  return req.user;
}

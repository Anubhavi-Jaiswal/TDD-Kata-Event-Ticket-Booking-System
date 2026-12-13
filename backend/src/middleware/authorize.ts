import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../generated/prisma/client.js';
import { ForbiddenError } from '../utils/errors.js';
import { currentUser } from './authenticate.js';

/**
 * Allows the request only if the authenticated user has `role` (e.g. 'ADMIN' -> 403
 * "Admin access required" otherwise). Must run after authenticate(); if it didn't,
 * currentUser() throws 401, so a wiring mistake fails closed instead of open.
 */
export function authorize(role: Role) {
  const label = role.charAt(0) + role.slice(1).toLowerCase();
  return (req: Request, _res: Response, next: NextFunction) => {
    if (currentUser(req).role !== role) throw new ForbiddenError(`${label} access required`);
    next();
  };
}

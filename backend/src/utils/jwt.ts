import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';
import { UnauthorizedError } from './errors.js';

export interface TokenSubject {
  id: string;
  role: Role;
}

const roles: readonly string[] = ['USER', 'ADMIN'] satisfies Role[];

/**
 * Verifies signature, algorithm and expiry, then checks the payload has the shape we
 * issue. Pinning `algorithms` blocks "alg: none" and algorithm-confusion attacks.
 */
export function verifyToken(token: string): TokenSubject {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) throw new UnauthorizedError('Token expired');
    throw new UnauthorizedError('Invalid token');
  }

  if (typeof payload === 'string' || !payload.sub || !roles.includes(payload.role)) {
    throw new UnauthorizedError('Invalid token');
  }
  return { id: payload.sub, role: payload.role as Role };
}

/** Signs a short-lived HS256 token: `sub` = user id, `role` used for authorisation. */
export function signToken({ id, role }: TokenSubject): string {
  return jwt.sign({ role }, env.JWT_SECRET, {
    subject: id,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

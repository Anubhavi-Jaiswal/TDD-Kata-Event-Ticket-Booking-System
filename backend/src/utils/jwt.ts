import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

export interface TokenSubject {
  id: string;
  role: Role;
}

/** Signs a short-lived HS256 token: `sub` = user id, `role` used for authorisation. */
export function signToken({ id, role }: TokenSubject): string {
  return jwt.sign({ role }, env.JWT_SECRET, {
    subject: id,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

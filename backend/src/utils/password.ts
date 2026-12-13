import bcrypt from 'bcrypt';
import { env } from '../config/env.js';

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.BCRYPT_SALT_ROUNDS);
}

/** Blocking variant: only for one-off work at startup, never inside a request. */
export function hashPasswordSync(plain: string): string {
  return bcrypt.hashSync(plain, env.BCRYPT_SALT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

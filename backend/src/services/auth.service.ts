import { randomUUID } from 'node:crypto';
import { userRepository, type PublicUser } from '../repositories/user.repository.js';
import { ConflictError, UnauthorizedError } from '../utils/errors.js';
import { signToken } from '../utils/jwt.js';
import { hashPassword, hashPasswordSync, verifyPassword } from '../utils/password.js';
import { isUniqueViolation } from '../utils/prismaErrors.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validators.js';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

/**
 * A real bcrypt hash (same cost as user hashes) of a random value. When the email is
 * unknown we still run one bcrypt comparison against it, so "no such user" takes as
 * long as "wrong password" and response timing cannot reveal which emails exist.
 */
const DUMMY_HASH = hashPasswordSync(randomUUID());

export const authService = {
  /** Public registration ALWAYS creates a USER; admins come only from the seed script. */
  async register({ name, email, password }: RegisterInput): Promise<AuthResult> {
    const passwordHash = await hashPassword(password);
    try {
      // No "check then insert": the UNIQUE index decides, so two simultaneous
      // registrations with one email cannot both succeed.
      const user = await userRepository.create({ name, email, passwordHash });
      return { user, token: signToken(user) };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('Email is already registered');
      throw error;
    }
  },

  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const found = await userRepository.findByEmailWithPasswordHash(email);
    const passwordMatches = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);

    // One message for both failures, so the response never confirms an email exists.
    if (!found || !passwordMatches) throw new UnauthorizedError('Invalid email or password');

    const { passwordHash: _hash, ...user } = found;
    return { user, token: signToken(user) };
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) throw new UnauthorizedError('User no longer exists');
    return user;
  },
};

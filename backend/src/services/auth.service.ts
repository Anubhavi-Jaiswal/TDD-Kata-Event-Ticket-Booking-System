import { userRepository, type PublicUser } from '../repositories/user.repository.js';
import { ConflictError } from '../utils/errors.js';
import { signToken } from '../utils/jwt.js';
import { hashPassword } from '../utils/password.js';
import { isUniqueViolation } from '../utils/prismaErrors.js';
import type { RegisterInput } from '../validators/auth.validators.js';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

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
};

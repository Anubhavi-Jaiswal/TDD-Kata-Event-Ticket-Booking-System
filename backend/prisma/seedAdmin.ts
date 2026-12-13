import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';
import { registerSchema } from '../src/validators/auth.validators.js';

interface AdminCredentials {
  name?: string;
  email?: string;
  password?: string;
}

/**
 * The ONLY way to create an ADMIN (public registration always creates USERs).
 * Credentials come from the environment and must pass the same rules as registration.
 * Idempotent: an existing account with that email is promoted to ADMIN, and its
 * password is deliberately left unchanged so seeding never resets anyone's password.
 */
export async function seedAdmin(credentials: AdminCredentials) {
  const parsed = registerSchema.safeParse({ name: 'Administrator', ...credentials });
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid admin credentials (check ADMIN_EMAIL / ADMIN_PASSWORD): ${problems}`);
  }

  const { name, email, password } = parsed.data;
  return prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash: await hashPassword(password), role: 'ADMIN' },
    update: { role: 'ADMIN' },
    select: { id: true, email: true, role: true },
  });
}

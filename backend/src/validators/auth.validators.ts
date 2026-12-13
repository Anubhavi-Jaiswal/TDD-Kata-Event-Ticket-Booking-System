import { z } from 'zod';

/** Trimmed + lowercased before the format check, so ' A@B.com ' is stored as 'a@b.com'. */
const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Must be a valid email address' }).max(255));

const password = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  // bcrypt silently ignores everything after 72 BYTES, so reject longer input instead.
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes')
  .refine((value) => /[A-Za-z]/.test(value), 'Password must contain at least one letter')
  .refine((value) => /\d/.test(value), 'Password must contain at least one number');

// .strict(): unknown keys (e.g. "role") are rejected, so a client can never choose its role.
export const registerSchema = z.strictObject({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  email,
  password,
});

// Login deliberately does NOT re-apply the password policy: it only checks the
// password is present, and never hints at what a valid password looks like.
export const loginSchema = z.strictObject({
  email,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

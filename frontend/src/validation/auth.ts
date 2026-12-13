import { z } from 'zod';

// Mirrors backend/src/validators/auth.validators.ts so users get instant feedback.
// The server re-validates everything; these rules exist only for the user's benefit.

const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email({ error: 'Enter a valid email address' }));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const PASSWORD_HINT = 'At least 8 characters, with a letter and a number';

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'Password is too long')
    .refine((value) => /[A-Za-z]/.test(value), 'Password must contain at least one letter')
    .refine((value) => /\d/.test(value), 'Password must contain at least one number'),
});
export type RegisterValues = z.infer<typeof registerSchema>;

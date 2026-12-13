import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must be a PostgreSQL connection URL (postgresql://...)'),
  // 32+ chars: a short HMAC secret can be brute-forced offline from any issued token.
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1h'),
  // Comma-separated list of exact origins allowed to call the API from a browser, e.g.
  // "https://encore.vercel.app,https://encore.example.com". No wildcards.
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().regex(/^https?:\/\/[^/\s*]+$/, 'each origin must look like https://host'))
        .min(1),
    ),
  // Work factor: each +1 doubles hashing time. 12 is ~250ms; tests use 4 for speed.
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
});

export type Env = z.infer<typeof envSchema>;

/** Validates raw environment variables. Throws one readable error listing every problem. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

/** Validated once at startup: the app refuses to boot with bad configuration. */
export const env = parseEnv(process.env);

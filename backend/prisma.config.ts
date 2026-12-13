import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Read directly (not via Prisma's env() helper, which throws when unset) so
    // `prisma generate` works on a fresh clone before .env exists. Commands that
    // need a database still fail clearly without it.
    url: process.env.DATABASE_URL,
  },
});

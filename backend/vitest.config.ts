import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Fixed env for every test run, so tests never depend on a developer's .env file.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters-long',
      JWT_EXPIRES_IN: '1h',
      DATABASE_URL:
        'postgresql://ticketing:ticketing@localhost:5433/ticketing_test?connection_limit=20',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          // Integration files share one database, so run them one file at a time.
          fileParallelism: false,
        },
      },
    ],
  },
});

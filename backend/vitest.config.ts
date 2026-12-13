import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './tests/setup/testDatabase.js';

export default defineConfig({
  test: {
    environment: 'node',
    // Fixed env for every test run, so tests never depend on a developer's .env file.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters-long',
      JWT_EXPIRES_IN: '1h',
      BCRYPT_SALT_ROUNDS: '4',
      DATABASE_URL: TEST_DATABASE_URL,
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Generated Prisma client, type declarations and the listen() entry point.
      exclude: ['src/generated/**', 'src/types/**', 'src/server.ts'],
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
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
          globalSetup: ['tests/setup/globalSetup.ts'],
          // Integration files share one database, so run them one file at a time.
          fileParallelism: false,
        },
      },
    ],
  },
});

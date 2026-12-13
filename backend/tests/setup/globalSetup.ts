import { execSync } from 'node:child_process';
import pg from 'pg';
import { TEST_DATABASE_URL } from './testDatabase.js';

/**
 * Runs once before the integration suite:
 * 1. refuses to run against anything but the local test database,
 * 2. drops every table so the schema always matches the migrations exactly,
 * 3. applies all migrations with `prisma migrate deploy`.
 */
export default async function globalSetup() {
  const url = new URL(TEST_DATABASE_URL);
  if (url.port !== '5433' || !url.pathname.endsWith('_test')) {
    throw new Error(`Refusing to reset a non-test database: ${url.host}${url.pathname}`);
  }

  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  try {
    await client.connect();
  } catch (error) {
    throw new Error(
      'Cannot reach the test database on localhost:5433. Start it with `docker compose up -d db-test`.',
      { cause: error },
    );
  }
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.end();

  try {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });
  } catch (error) {
    const stderr = (error as { stderr?: Buffer }).stderr?.toString().trim();
    throw new Error(`prisma migrate deploy failed against the test database:\n${stderr}`, {
      cause: error,
    });
  }
}

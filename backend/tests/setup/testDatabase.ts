/**
 * The isolated test database (the `db-test` service in docker-compose.yml, port 5433).
 * connection_limit=20 lets concurrency tests really run requests in parallel.
 */
export const TEST_DATABASE_URL =
  'postgresql://ticketing:ticketing@localhost:5433/ticketing_test?connection_limit=20';

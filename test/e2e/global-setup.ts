import { PostgreSqlContainer } from '@testcontainers/postgresql';

export default async function globalSetup() {
  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('iobios_test_db')
    .withUsername('postgres')
    .withPassword('postgres')
    .start();

  // Expose connection details via env vars for the test processes
  process.env.DB_HOST = container.getHost();
  process.env.DB_PORT = container.getMappedPort(5432).toString();
  process.env.DB_USERNAME = container.getUsername();
  process.env.DB_PASSWORD = container.getPassword();
  process.env.DB_NAME = container.getDatabase();

  // Store container reference for teardown
  (globalThis as any).__POSTGRES_CONTAINER__ = container;

  // Also expose for Jest workers via globalConfig
  process.env.TEST_DB_HOST = container.getHost();
  process.env.TEST_DB_PORT = container.getMappedPort(5432).toString();
}

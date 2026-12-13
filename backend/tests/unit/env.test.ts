import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('parseEnv', () => {
  it('returns typed config with defaults for optional values', () => {
    expect(parseEnv(valid)).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      DATABASE_URL: valid.DATABASE_URL,
      JWT_SECRET: valid.JWT_SECRET,
      JWT_EXPIRES_IN: '1h',
      CORS_ORIGIN: ['http://localhost:5173'],
      BCRYPT_SALT_ROUNDS: 12,
    });
  });

  it('accepts several CORS origins separated by commas, ignoring spaces and trailing slashes', () => {
    expect(
      parseEnv({ ...valid, CORS_ORIGIN: 'https://encore.vercel.app/, https://encore.example.com' })
        .CORS_ORIGIN,
    ).toEqual(['https://encore.vercel.app', 'https://encore.example.com']);
  });

  it('rejects a CORS origin that is not an http(s) origin', () => {
    expect(() => parseEnv({ ...valid, CORS_ORIGIN: 'encore.vercel.app' })).toThrow(/CORS_ORIGIN/);
    expect(() => parseEnv({ ...valid, CORS_ORIGIN: '*' })).toThrow(/CORS_ORIGIN/);
  });

  it('rejects a bcrypt cost outside 4-15', () => {
    expect(() => parseEnv({ ...valid, BCRYPT_SALT_ROUNDS: '3' })).toThrow(/BCRYPT_SALT_ROUNDS/);
    expect(() => parseEnv({ ...valid, BCRYPT_SALT_ROUNDS: '16' })).toThrow(/BCRYPT_SALT_ROUNDS/);
  });

  it('coerces PORT from a string to a number', () => {
    expect(parseEnv({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('fails fast when JWT_SECRET is missing', () => {
    const { JWT_SECRET: _omit, ...rest } = valid;

    expect(() => parseEnv(rest)).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('rejects a DATABASE_URL that is not a PostgreSQL URL', () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});

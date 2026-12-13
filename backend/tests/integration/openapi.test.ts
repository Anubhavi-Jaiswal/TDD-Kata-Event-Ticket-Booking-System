/**
 * Keeps the hand-written OpenAPI document honest: it must be valid, list exactly the
 * API's endpoints, and every documented operation must exist in the running app.
 */
import SwaggerParser from '@apidevtools/swagger-parser';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const app = createApp();
const SAMPLE_ID = '2b1f0c56-9a0e-4c4b-8a53-1d3f5e7a9b10';

/** The API contract from docs/BLUEPRINT.md §7.2. */
const EXPECTED_OPERATIONS = [
  'POST /auth/register',
  'POST /auth/login',
  'GET /auth/me',
  'GET /events',
  'GET /events/search',
  'GET /events/{id}',
  'POST /events',
  'PUT /events/{id}',
  'DELETE /events/{id}',
  'POST /events/{id}/add-seats',
  'POST /events/{id}/book',
  'GET /bookings/me',
  'POST /bookings/{id}/cancel',
];

const PROTECTED = [
  'GET /auth/me',
  'POST /events',
  'PUT /events/{id}',
  'DELETE /events/{id}',
  'POST /events/{id}/add-seats',
  'POST /events/{id}/book',
  'GET /bookings/me',
  'POST /bookings/{id}/cancel',
];

type Operation = { security?: unknown[]; responses: Record<string, unknown> };
type Spec = {
  openapi: string;
  servers: { url: string }[];
  paths: Record<string, Record<string, Operation>>;
};

async function fetchSpec(): Promise<Spec> {
  const res = await request(app).get('/api/docs/openapi.json');
  expect(res.status).toBe(200);
  return res.body;
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

/** Path items may also hold shared keys such as `parameters`; only HTTP verbs are operations. */
function operationsOf(spec: Spec) {
  return Object.entries(spec.paths).flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([method]) => HTTP_METHODS.has(method))
      .map(([method, op]) => ({
        key: `${method.toUpperCase()} ${path}`,
        method,
        path,
        op,
      })),
  );
}

describe('OpenAPI documentation', () => {
  it('serves a valid OpenAPI 3 document', async () => {
    const spec = await fetchSpec();

    expect(spec.openapi).toMatch(/^3\./);
    await expect(SwaggerParser.validate(structuredClone(spec) as never)).resolves.toBeDefined();
  });

  it('documents exactly the endpoints of the API contract', async () => {
    const spec = await fetchSpec();

    expect(
      operationsOf(spec)
        .map((o) => o.key)
        .sort(),
    ).toEqual([...EXPECTED_OPERATIONS].sort());
  });

  it('every documented operation is routed by the app (no 404 "Route not found")', async () => {
    const spec = await fetchSpec();
    const base = spec.servers[0]!.url;

    for (const { method, path, key } of operationsOf(spec)) {
      const url = base + path.replace('{id}', SAMPLE_ID);
      const res = await (request(app) as unknown as Record<string, (u: string) => request.Test>)[
        method
      ]!(url);
      expect(res.body.message ?? '', key).not.toMatch(/^Route not found/);
    }
  });

  it('declares bearer auth and a 401 response on every protected operation', async () => {
    const spec = await fetchSpec();

    for (const { key, op } of operationsOf(spec)) {
      if (!PROTECTED.includes(key)) continue;
      expect(op.security, key).toEqual([{ bearerAuth: [] }]);
      expect(Object.keys(op.responses), key).toContain('401');
    }
  });

  it('serves the interactive Swagger UI at /api/docs', async () => {
    const res = await request(app).get('/api/docs/');

    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});

import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const app = createApp();

describe('App shell', () => {
  it('GET /api/health returns 200 with the success envelope', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: 'OK',
      data: { status: 'ok' },
    });
  });

  it('allows browser requests only from the configured CORS origins', async () => {
    // Tests use the default CORS_ORIGIN, the local frontend.
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('unknown routes return 404 with the error envelope', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/does-not-exist',
      errors: [],
    });
  });

  it('malformed JSON bodies return 400 with the error envelope', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Malformed JSON body',
      errors: [],
    });
  });

  it('rejects a body over the 100kb limit with 413, not 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(200_000) }));

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      success: false,
      message: 'Request body is too large',
      errors: [],
    });
  });

  it('passes through other client errors from the body parser (unsupported charset -> 415)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json; charset=latin1')
      .send('{"email":"a@b.co","password":"x"}');

    expect(res.status).toBe(415);
    expect(res.body.success).toBe(false);
  });

  it('sets security headers and hides the X-Powered-By header', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

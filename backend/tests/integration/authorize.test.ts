/**
 * The real middleware chain (authenticate -> authorize -> handler -> errorHandler) on a
 * small probe app, with real signed tokens. Admin routes added later reuse this exact
 * chain, and their own tests check it again end-to-end.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/middleware/authenticate.js';
import { authorize } from '../../src/middleware/authorize.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { bearer, tokenFor } from '../setup/auth.js';

const ok = (_req: express.Request, res: express.Response) => {
  res.json({ success: true });
};

const app = express();
app.get('/admin-only', authenticate, authorize('ADMIN'), ok);
app.get('/missing-authenticate', authorize('ADMIN'), ok);
app.use(errorHandler);

const user = { id: '7d3c3c4e-1111-4c3a-9f7e-000000000001', role: 'USER' };
const admin = { id: '7d3c3c4e-1111-4c3a-9f7e-000000000002', role: 'ADMIN' };

describe('authorize middleware', () => {
  it('lets an ADMIN through', async () => {
    const res = await request(app)
      .get('/admin-only')
      .set(bearer(tokenFor(admin)));

    expect(res.status).toBe(200);
  });

  it('rejects a USER with 403', async () => {
    const res = await request(app)
      .get('/admin-only')
      .set(bearer(tokenFor(user)));

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'Admin access required', errors: [] });
  });

  it('rejects an anonymous request with 401 before checking the role', async () => {
    const res = await request(app).get('/admin-only');

    expect(res.status).toBe(401);
  });

  it('fails closed (401) if a route forgets to run authenticate first', async () => {
    const res = await request(app)
      .get('/missing-authenticate')
      .set(bearer(tokenFor(admin)));

    expect(res.status).toBe(401);
  });
});

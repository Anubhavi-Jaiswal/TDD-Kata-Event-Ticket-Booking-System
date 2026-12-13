import { readFileSync } from 'node:fs';
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

// backend/openapi.yaml is two levels up from both src/routes and dist/routes.
const spec = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));

export const docsRouter = Router();

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(spec);
});
docsRouter.use('/', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Ticketing API' }));

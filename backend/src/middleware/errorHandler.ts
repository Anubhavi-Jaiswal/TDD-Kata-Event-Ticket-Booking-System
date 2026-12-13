import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../utils/apiResponse.js';
import { AppError } from '../utils/errors.js';

/** body-parser marks unparseable JSON with this `type`. */
function isMalformedJson(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    (err as SyntaxError & { type?: string }).type === 'entity.parse.failed'
  );
}

/**
 * Central error handler: the ONLY place errors become HTTP responses.
 * Known errors keep their status and message; anything else becomes a generic 500
 * so stack traces and database details never reach the client.
 */
// Express recognises error middleware by its 4 parameters, so `_next` must stay.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  if (isMalformedJson(err)) {
    return sendError(res, 400, 'Malformed JSON body');
  }

  console.error('Unhandled error:', err);
  return sendError(res, 500, 'Internal server error');
}

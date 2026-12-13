import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../utils/apiResponse.js';
import { AppError } from '../utils/errors.js';

interface ExposedHttpError {
  status: number;
  type?: string;
  message: string;
}

/**
 * body-parser (and other http-errors producers) mark client errors with a 4xx `status`
 * and `expose: true`, meaning the message is safe to show. Anything else is unexpected.
 */
function asClientHttpError(err: unknown): ExposedHttpError | null {
  if (typeof err !== 'object' || err === null) return null;
  const { status, expose } = err as { status?: unknown; expose?: unknown };
  const isClientStatus = typeof status === 'number' && status >= 400 && status < 500;
  return isClientStatus && expose === true ? (err as ExposedHttpError) : null;
}

/** Friendlier wording for the body-parser errors clients actually hit. */
const bodyParserMessages: Record<string, string> = {
  'entity.parse.failed': 'Malformed JSON body',
  'entity.too.large': 'Request body is too large',
};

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

  const httpError = asClientHttpError(err);
  if (httpError) {
    const message = (httpError.type && bodyParserMessages[httpError.type]) ?? httpError.message;
    return sendError(res, httpError.status, message);
  }

  console.error('Unhandled error:', err);
  return sendError(res, 500, 'Internal server error');
}

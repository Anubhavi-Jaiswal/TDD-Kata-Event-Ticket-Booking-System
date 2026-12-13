import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../utils/errors.js';

interface Schemas {
  body?: ZodType;
}

/**
 * Validates the request against Zod schemas and replaces req.body with the parsed
 * (trimmed, normalised, unknown-keys-rejected) value, so controllers only ever see
 * clean input. Failures become a 400 with one entry per invalid field.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        throw new ValidationError(
          result.error.issues.map((issue) => ({
            field: issue.path.join('.') || 'body',
            message: issue.message,
          })),
        );
      }
      req.body = result.data;
    }
    next();
  };
}

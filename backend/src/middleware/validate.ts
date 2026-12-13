import type { NextFunction, Request, Response } from 'express';
import type { ZodError, ZodType } from 'zod';
import { ValidationError, type FieldError } from '../utils/errors.js';

interface Schemas {
  body?: ZodType;
}

/** One entry per problem; an unknown key is reported under its own name (e.g. "role"). */
function toFieldErrors(error: ZodError): FieldError[] {
  return error.issues.flatMap((issue) => {
    const prefix = issue.path.join('.');
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        field: prefix ? `${prefix}.${key}` : key,
        message: `Unknown field "${key}" is not allowed`,
      }));
    }
    return [{ field: prefix || 'body', message: issue.message }];
  });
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
      if (!result.success) throw new ValidationError(toFieldErrors(result.error));
      req.body = result.data;
    }
    next();
  };
}

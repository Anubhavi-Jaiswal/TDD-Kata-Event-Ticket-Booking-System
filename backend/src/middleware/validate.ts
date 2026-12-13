import type { NextFunction, Request, Response } from 'express';
import type { ZodError, ZodType } from 'zod';
import { ValidationError, type FieldError } from '../utils/errors.js';

interface Schemas {
  params?: ZodType;
  query?: ZodType;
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
 * PostgreSQL text columns cannot store U+0000, so a NUL reaching a query fails with a
 * database error (500). Reject it up front, anywhere in the input, naming the field.
 */
function findNulCharacters(value: unknown, path: string[] = []): FieldError[] {
  if (typeof value === 'string') {
    return value.includes('\u0000')
      ? [{ field: path.join('.') || 'body', message: 'Must not contain NUL characters' }]
      : [];
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      findNulCharacters(child, [...path, key]),
    );
  }
  return [];
}

/**
 * Validates params, query and body against Zod schemas and replaces them with the parsed
 * (coerced, trimmed, normalised, unknown-keys-rejected) values, so controllers only ever
 * see clean input. All failures are collected into a single 400.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const errors: FieldError[] = [];
    const parsed: Partial<Record<keyof Schemas, unknown>> = {};

    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const nulErrors = findNulCharacters(req[part]);
      if (nulErrors.length > 0) {
        errors.push(...nulErrors);
        continue;
      }
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) parsed[part] = result.data;
      else errors.push(...toFieldErrors(result.error));
    }

    if (errors.length > 0) throw new ValidationError(errors);

    if ('params' in parsed) req.params = parsed.params as Request['params'];
    if ('body' in parsed) req.body = parsed.body;
    // Express 5 exposes req.query as a getter, so it must be redefined, not assigned.
    if ('query' in parsed) {
      Object.defineProperty(req, 'query', { value: parsed.query, writable: true });
    }
    next();
  };
}

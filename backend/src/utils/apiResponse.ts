import type { Response } from 'express';
import type { FieldError } from './errors.js';

/** Every successful response has this shape: { success: true, message, data, meta? } */
export function sendSuccess<T>(
  res: Response,
  {
    status = 200,
    message,
    data,
    meta,
  }: { status?: number; message: string; data: T; meta?: object },
) {
  return res.status(status).json({ success: true, message, data, ...(meta ? { meta } : {}) });
}

/** Every error response has this shape: { success: false, message, errors } */
export function sendError(
  res: Response,
  status: number,
  message: string,
  errors: FieldError[] = [],
) {
  return res.status(status).json({ success: false, message, errors });
}

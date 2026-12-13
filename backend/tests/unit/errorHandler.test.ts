import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/utils/errors.js';

function mockResponse() {
  const res = {} as Response;
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

function run(err: unknown) {
  const res = mockResponse();
  errorHandler(err, {} as Request, res, vi.fn() as NextFunction);
  return res;
}

describe('errorHandler', () => {
  it.each([
    [new NotFoundError('Event not found'), 404, 'Event not found'],
    [new ConflictError('Event code already exists'), 409, 'Event code already exists'],
    [new UnauthorizedError('Token expired'), 401, 'Token expired'],
    [new ForbiddenError('Admin access required'), 403, 'Admin access required'],
  ])('maps %s to its status code and message', (err, status, message) => {
    const res = run(err);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ success: false, message, errors: [] });
  });

  it('includes field errors for validation failures', () => {
    const err = new ValidationError([{ field: 'tickets', message: 'Must be a whole number' }]);

    const res = run(err);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Validation failed',
      errors: [{ field: 'tickets', message: 'Must be a whole number' }],
    });
  });

  it('hides the details of unexpected errors behind a generic 500', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('relation "events" does not exist at character 15');

    const res = run(err);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  });

  it('AppError subclasses are instances of AppError', () => {
    expect(new NotFoundError('x')).toBeInstanceOf(AppError);
  });
});

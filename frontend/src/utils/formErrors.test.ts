import { ApiError } from '../api/client.ts';
import { applyServerErrors } from './formErrors.ts';

type Values = { name: string; email: string };
const FIELDS = ['name', 'email'] as const;

function run(error: unknown, messageFields = {}) {
  const setError = vi.fn();
  const message = applyServerErrors<Values>(error, setError, FIELDS, messageFields);
  return { message, setError };
}

describe('applyServerErrors', () => {
  it('puts field errors on their fields, focusing the first, and returns no form message', () => {
    const { message, setError } = run(
      new ApiError(400, 'Validation failed', [
        { field: 'name', message: 'Too long' },
        { field: 'email', message: 'Invalid' },
      ]),
    );

    expect(message).toBeNull();
    expect(setError).toHaveBeenNthCalledWith(
      1,
      'name',
      { type: 'server', message: 'Too long' },
      { shouldFocus: true },
    );
    expect(setError).toHaveBeenNthCalledWith(
      2,
      'email',
      { type: 'server', message: 'Invalid' },
      { shouldFocus: false },
    );
  });

  it('returns the message when some errors belong to fields the form does not have', () => {
    const { message, setError } = run(
      new ApiError(400, 'Validation failed', [
        { field: 'name', message: 'Too long' },
        { field: 'role', message: 'Unknown field "role" is not allowed' },
      ]),
    );

    expect(message).toBe('Validation failed');
    expect(setError).toHaveBeenCalledTimes(1);
  });

  it('returns the message for errors without fields', () => {
    expect(run(new ApiError(401, 'Invalid email or password')).message).toBe(
      'Invalid email or password',
    );
  });

  it('maps a known field-less message onto a field', () => {
    const { message, setError } = run(new ApiError(409, 'Email is already registered'), {
      'Email is already registered': 'email',
    });

    expect(message).toBeNull();
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'server', message: 'Email is already registered' },
      { shouldFocus: true },
    );
  });

  it('does not treat inherited object names in a message as field mappings', () => {
    const { message, setError } = run(new ApiError(409, 'constructor'), {
      'Email is taken': 'email',
    });

    expect(message).toBe('constructor');
    expect(setError).not.toHaveBeenCalled();
  });

  it('gives a generic message for anything that is not an ApiError', () => {
    expect(run(new TypeError('x is undefined')).message).toBe(
      'Something went wrong. Please try again.',
    );
  });
});

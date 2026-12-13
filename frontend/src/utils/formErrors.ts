import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../api/client.ts';

/**
 * Puts a failed request's errors where the user will look: field errors from the server
 * go on their inputs (when the form has that field); anything else is returned as a
 * message for the form-level alert.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: ReadonlyArray<Path<T>>,
  /** Messages without a field that still belong to one, e.g. a 409 "email taken". */
  messageFields: Partial<Record<string, Path<T>>> = {},
): string | null {
  const apiError =
    error instanceof ApiError ? error : new ApiError(0, 'Something went wrong. Please try again.');

  const fieldForMessage = Object.hasOwn(messageFields, apiError.message)
    ? messageFields[apiError.message]
    : undefined;
  if (fieldForMessage) {
    setError(fieldForMessage, { type: 'server', message: apiError.message }, { shouldFocus: true });
    return null;
  }

  const onFields = apiError.errors.filter((e) => fields.includes(e.field as Path<T>));
  onFields.forEach((e, i) =>
    setError(e.field as Path<T>, { type: 'server', message: e.message }, { shouldFocus: i === 0 }),
  );
  return onFields.length > 0 && onFields.length === apiError.errors.length
    ? null
    : apiError.message;
}

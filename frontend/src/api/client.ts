import axios, { AxiosError, AxiosHeaders } from 'axios';
import type { FieldError } from '../types/api.ts';
import { tokenStorage } from '../utils/tokenStorage.ts';

/** Every failed API call rejects with this, whatever went wrong. */
export class ApiError extends Error {
  readonly status: number;
  readonly errors: FieldError[];

  constructor(status: number, message: string, errors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15_000,
});

let onUnauthorized: (() => void) | null = null;

/** AuthContext registers here so an expired session logs the UI out. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers = AxiosHeaders.from(config.headers);
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

interface ErrorEnvelope {
  success: false;
  message: string;
  errors?: FieldError[];
}

function isErrorEnvelope(body: unknown): body is ErrorEnvelope {
  return (
    typeof body === 'object' &&
    body !== null &&
    (body as ErrorEnvelope).success === false &&
    typeof (body as ErrorEnvelope).message === 'string'
  );
}

function sentToken(error: AxiosError): string | null {
  const header = AxiosHeaders.from(error.config?.headers).get('Authorization');
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!(error instanceof AxiosError)) {
    return new ApiError(0, 'Something went wrong. Please try again.');
  }
  if (!error.response) {
    return error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT
      ? new ApiError(0, 'The server took too long to respond.')
      : new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const { status, data } = error.response;
  return isErrorEnvelope(data)
    ? new ApiError(status, data.message, data.errors ?? [])
    : new ApiError(status, 'Something went wrong. Please try again.');
}

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  const apiError = toApiError(error);

  // Only a rejected *session* token ends the session. A 401 on a request without a token is
  // a wrong password; a token that changed meanwhile belongs to a newer login.
  if (apiError.status === 401 && error instanceof AxiosError) {
    const token = sentToken(error);
    if (token && token === tokenStorage.get()) {
      tokenStorage.clear();
      onUnauthorized?.();
    }
  }
  return Promise.reject(apiError);
});

/** Encodes a path segment so an id can never change the URL's structure. */
export const segment = (value: string) => encodeURIComponent(value);

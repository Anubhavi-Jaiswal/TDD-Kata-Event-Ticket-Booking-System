import type { InternalAxiosRequestConfig } from 'axios';
import { apiClient } from '../api/client.ts';
import type { FieldError, PaginationMeta } from '../types/api.ts';
import { fakeAdapter, type FakeReply } from './fakeAdapter.ts';

type Handler = FakeReply | ((request: RecordedRequest) => FakeReply | Promise<FakeReply>);

export interface RecordedRequest {
  method: string;
  path: string;
  params: Record<string, unknown>;
  body: unknown;
  headers: InternalAxiosRequestConfig['headers'];
  /** Values of :named segments in the matched route pattern. */
  pathParams: Record<string, string>;
}

export const ok = (data: unknown, meta?: PaginationMeta): FakeReply => ({
  status: 200,
  data: { success: true, message: 'OK', data, ...(meta && { meta }) },
});

export const created = (data: unknown): FakeReply => ({ ...ok(data), status: 201 });

export const fail = (status: number, message: string, errors: FieldError[] = []): FakeReply => ({
  status,
  data: { success: false, message, errors },
});

function compile(pattern: string) {
  const names: string[] = [];
  const source = pattern.replace(/:(\w+)/g, (_, name: string) => {
    names.push(name);
    return '([^/]+)';
  });
  const regex = new RegExp(`^${source}$`);
  return (path: string) => {
    const match = regex.exec(path);
    if (!match) return null;
    return Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(match[i + 1]!)]));
  };
}

/**
 * A scripted fake of the backend, installed as Axios's adapter. Register replies with
 * `api.on('GET /events/:id', reply)`; every request is recorded. A request with no handler
 * gets the backend's real 404 envelope, so a missing script shows up as a visible failure.
 */
export function mockApi() {
  const routes: Array<{ method: string; match: ReturnType<typeof compile>; handler: Handler }> = [];
  const requests: RecordedRequest[] = [];
  apiClient.defaults.adapter = async (config) => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = config.url ?? '';
    for (const route of [...routes].reverse()) {
      const pathParams = route.method === method ? route.match(path) : null;
      if (!pathParams) continue;
      const request: RecordedRequest = {
        method,
        path,
        params: { ...(config.params ?? {}) },
        body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
        headers: config.headers,
        pathParams,
      };
      requests.push(request);
      const reply =
        typeof route.handler === 'function' ? await route.handler(request) : route.handler;
      return fakeAdapter(reply).adapter(config);
    }
    requests.push({
      method,
      path,
      params: {},
      body: undefined,
      headers: config.headers,
      pathParams: {},
    });
    return fakeAdapter(fail(404, `Route not found: ${method} ${path}`)).adapter(config);
  };

  const api = {
    requests,
    /** `api.on('POST /events/:id/book', created(booking))`. Later registrations win. */
    on(route: string, handler: Handler) {
      const [method, pattern] = route.split(' ') as [string, string];
      routes.push({ method, match: compile(pattern), handler });
      return api;
    },
    /** Requests made to `route` (e.g. 'GET /events/search'), in order. */
    calls(route: string) {
      const [method, pattern] = route.split(' ') as [string, string];
      const match = compile(pattern);
      return requests.filter((r) => r.method === method && match(r.path));
    },
  };
  return api;
}

/** A promise you resolve later, for asserting on loading states. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

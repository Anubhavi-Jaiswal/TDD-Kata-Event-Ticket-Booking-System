import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AuthProvider } from '../contexts/AuthContext.tsx';
import { ToastProvider } from '../contexts/ToastContext.tsx';
import { routes } from '../routes/AppRoutes.tsx';
import type { User } from '../types/api.ts';
import { tokenStorage } from '../utils/tokenStorage.ts';
import { mockApi, ok } from './mockApi.ts';

export const TEST_TOKEN = 'test.jwt.token';

/**
 * Renders the real app (providers + route table) at `path` against a fresh fake API.
 * Pass `as` to start logged in: a token is stored and GET /auth/me returns that user.
 * Script further replies with `api.on(...)` before the requests happen.
 */
export function renderRoute(path: string, { as }: { as?: User } = {}) {
  const api = mockApi();
  if (as) {
    tokenStorage.set(TEST_TOKEN);
    api.on('GET /auth/me', ok({ user: as }));
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>,
  );
  return { ...result, router, api };
}

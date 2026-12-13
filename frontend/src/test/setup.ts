import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import { apiClient, setUnauthorizedHandler } from '../api/client.ts';

// Login, sign-up and admin pages are lazy-loaded; the first test to open one also waits
// for Vite to compile it, which can pass the default 1s wait on a cold run.
configure({ asyncUtilTimeout: 3000 });

// jsdom has no layout, so window.scrollTo only logs "not implemented"; ScrollRestoration
// calls it on every navigation. Tests that care spy on it.
window.scrollTo = () => {};

const realAdapter = apiClient.defaults.adapter;

afterEach(() => {
  cleanup();
  localStorage.clear();
  apiClient.defaults.adapter = realAdapter;
  setUnauthorizedHandler(null);
});

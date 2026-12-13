import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { apiClient, setUnauthorizedHandler } from '../api/client.ts';

const realAdapter = apiClient.defaults.adapter;

afterEach(() => {
  cleanup();
  localStorage.clear();
  apiClient.defaults.adapter = realAdapter;
  setUnauthorizedHandler(null);
});

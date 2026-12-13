import { AxiosError } from 'axios';
import { fakeAdapter, networkFailureAdapter } from '../test/fakeAdapter.ts';
import { tokenStorage } from '../utils/tokenStorage.ts';
import { ApiError, apiClient, setUnauthorizedHandler } from './client.ts';

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  setUnauthorizedHandler(null);
});

async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('Expected the request to fail');
}

describe('apiClient requests', () => {
  it('uses /api as the base URL by default', () => {
    expect(apiClient.defaults.baseURL).toBe('/api');
  });

  it('sends the stored token as a Bearer header', async () => {
    tokenStorage.set('stored.jwt.token');
    const fake = fakeAdapter({ status: 200, data: { success: true } });
    apiClient.defaults.adapter = fake.adapter;

    await apiClient.get('/auth/me');

    expect(fake.requests[0]!.headers.Authorization).toBe('Bearer stored.jwt.token');
  });

  it('sends no Authorization header when logged out', async () => {
    const fake = fakeAdapter({ status: 200, data: { success: true } });
    apiClient.defaults.adapter = fake.adapter;

    await apiClient.get('/events');

    expect(fake.requests[0]!.headers.Authorization).toBeUndefined();
  });
});

describe('apiClient errors', () => {
  it('turns the error envelope into an ApiError with status, message and field errors', async () => {
    apiClient.defaults.adapter = fakeAdapter({
      status: 400,
      data: {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'tickets', message: 'Tickets must be at most 10' }],
      },
    }).adapter;

    const error = await failureOf(apiClient.post('/events/x/book', { tickets: 11 }));

    expect(error.status).toBe(400);
    expect(error.message).toBe('Validation failed');
    expect(error.errors).toEqual([{ field: 'tickets', message: 'Tickets must be at most 10' }]);
  });

  it('keeps the server message for conflicts', async () => {
    apiClient.defaults.adapter = fakeAdapter({
      status: 409,
      data: { success: false, message: 'Not enough seats available: 2 left', errors: [] },
    }).adapter;

    const error = await failureOf(apiClient.post('/events/x/book', { tickets: 3 }));

    expect(error).toMatchObject({ status: 409, message: 'Not enough seats available: 2 left' });
  });

  it('gives a readable message when the server cannot be reached', async () => {
    apiClient.defaults.adapter = networkFailureAdapter();

    const error = await failureOf(apiClient.get('/events'));

    expect(error.status).toBe(0);
    expect(error.message).toBe('Could not reach the server. Check your connection and try again.');
  });

  it('gives a readable message on timeout', async () => {
    apiClient.defaults.adapter = networkFailureAdapter(AxiosError.ECONNABORTED);

    const error = await failureOf(apiClient.get('/events'));

    expect(error).toMatchObject({ status: 0, message: 'The server took too long to respond.' });
  });

  it('does not show raw bodies that are not our envelope (e.g. a proxy error page)', async () => {
    apiClient.defaults.adapter = fakeAdapter({
      status: 502,
      data: '<html>Bad Gateway</html>',
    }).adapter;

    const error = await failureOf(apiClient.get('/events'));

    expect(error).toMatchObject({
      status: 502,
      message: 'Something went wrong. Please try again.',
      errors: [],
    });
  });
});

describe('apiClient on 401', () => {
  const expired = { status: 401, data: { success: false, message: 'Token expired', errors: [] } };

  it('clears the stored session and notifies the app when a sent token is rejected', async () => {
    tokenStorage.set('expired.jwt.token');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    apiClient.defaults.adapter = fakeAdapter(expired).adapter;

    const error = await failureOf(apiClient.get('/bookings/me'));

    expect(error).toMatchObject({ status: 401, message: 'Token expired' });
    expect(tokenStorage.get()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not log anyone out for a 401 on a request without a token (wrong password)', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    apiClient.defaults.adapter = fakeAdapter({
      status: 401,
      data: { success: false, message: 'Invalid email or password', errors: [] },
    }).adapter;

    const error = await failureOf(apiClient.post('/auth/login', {}));

    expect(error.message).toBe('Invalid email or password');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('does not clear a newer token that was stored while the request was in flight', async () => {
    tokenStorage.set('old.jwt.token');
    apiClient.defaults.adapter = fakeAdapter(() => {
      tokenStorage.set('new.jwt.token'); // e.g. the user logged in again in another tab
      return expired;
    }).adapter;

    await failureOf(apiClient.get('/bookings/me'));

    expect(tokenStorage.get()).toBe('new.jwt.token');
  });
});

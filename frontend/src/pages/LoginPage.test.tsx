import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeUser } from '../test/fixtures.ts';
import { deferred, fail, ok } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';
import { tokenStorage } from '../utils/tokenStorage.ts';

const alice = makeUser({ name: 'Alice Doe' });

async function fillAndSubmit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  it('has email and password fields and a link to sign up', async () => {
    renderRoute('/login');

    expect(await screen.findByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
  });

  it('validates before calling the API', async () => {
    const { api } = renderRoute('/login');
    await screen.findByLabelText('Email');

    await fillAndSubmit('', '');
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();

    await fillAndSubmit('not-an-email', 'x');
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(api.calls('POST /auth/login')).toHaveLength(0);
  });

  it('can show and hide the password', async () => {
    renderRoute('/login');
    const password = await screen.findByLabelText('Password');

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('logs in: busy while waiting, then stores the token, greets and goes home', async () => {
    const { api, router } = renderRoute('/login');
    const reply = deferred<ReturnType<typeof ok>>();
    api.on('POST /auth/login', () => reply.promise);
    await screen.findByLabelText('Email');

    await fillAndSubmit('alice@example.com', 'secret123');

    const button = screen.getByRole('button', { name: /log in/i });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(api.calls('POST /auth/login')[0]!.body).toEqual({
      email: 'alice@example.com',
      password: 'secret123',
    });

    reply.resolve(ok({ user: alice, token: 'new.jwt' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Welcome back, Alice!');
    // GuestRoute redirects in an effect after the render that shows the toast.
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(tokenStorage.get()).toBe('new.jwt');
  });

  it('returns to the protected page the user was trying to open', async () => {
    const { api, router } = renderRoute('/bookings');
    api.on('POST /auth/login', ok({ user: alice, token: 'new.jwt' }));
    api.on('GET /bookings/me', ok([]));
    await screen.findByLabelText('Email');

    await fillAndSubmit('alice@example.com', 'secret123');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'My bookings' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/bookings');
  });

  it('shows the server’s message for wrong credentials and stays on the page', async () => {
    const { api, router } = renderRoute('/login');
    api.on('POST /auth/login', fail(401, 'Invalid email or password'));
    await screen.findByLabelText('Email');

    await fillAndSubmit('alice@example.com', 'wrongpass1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com');
  });

  it('explains when the server cannot be reached', async () => {
    const { api } = renderRoute('/login');
    api.on('POST /auth/login', { status: 502, data: '<html>' });
    await screen.findByLabelText('Email');

    await fillAndSubmit('alice@example.com', 'secret123');

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeUser } from '../test/fixtures.ts';
import { created, fail } from '../test/mockApi.ts';
import { renderRoute } from '../test/renderRoute.tsx';
import { tokenStorage } from '../utils/tokenStorage.ts';

async function fillAndSubmit({
  name = 'Alice Doe',
  email = 'alice@example.com',
  password = 'secret123',
} = {}) {
  if (name) await userEvent.type(screen.getByLabelText('Name'), name);
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage', () => {
  it('explains the password rules up front and links to login', async () => {
    renderRoute('/register');

    expect(await screen.findByLabelText('Password')).toHaveAccessibleDescription(
      'At least 8 characters, with a letter and a number',
    );
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  });

  it('applies the same rules as the server before calling it', async () => {
    const { api } = renderRoute('/register');
    await screen.findByLabelText('Name');

    await fillAndSubmit({ name: '', email: '', password: 'short1' });
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'lettersonly');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('Password must contain at least one number'),
    ).toBeInTheDocument();

    expect(api.calls('POST /auth/register')).toHaveLength(0);
  });

  it('creates the account, logs in and welcomes the user', async () => {
    const { api, router } = renderRoute('/register');
    api.on('POST /auth/register', created({ user: makeUser(), token: 'fresh.jwt' }));
    await screen.findByLabelText('Name');

    await fillAndSubmit();

    expect(await screen.findByRole('status')).toHaveTextContent('Welcome to Encore, Alice!');
    // GuestRoute redirects in an effect after the render that shows the toast.
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(tokenStorage.get()).toBe('fresh.jwt');
  });

  it('sends only name, email and password: never a role', async () => {
    const { api } = renderRoute('/register');
    api.on('POST /auth/register', created({ user: makeUser(), token: 't' }));
    await screen.findByLabelText('Name');

    await fillAndSubmit();

    await screen.findByRole('status');
    expect(api.calls('POST /auth/register')[0]!.body).toEqual({
      name: 'Alice Doe',
      email: 'alice@example.com',
      password: 'secret123',
    });
  });

  it('shows a taken email on the email field', async () => {
    const { api } = renderRoute('/register');
    api.on('POST /auth/register', fail(409, 'Email is already registered'));
    await screen.findByLabelText('Name');

    await fillAndSubmit();

    const email = screen.getByLabelText('Email');
    expect(await screen.findByText('Email is already registered')).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Email is already registered');
  });

  it('puts server field errors on the matching fields', async () => {
    const { api } = renderRoute('/register');
    api.on(
      'POST /auth/register',
      fail(400, 'Validation failed', [
        { field: 'name', message: 'Name must be at most 100 characters' },
      ]),
    );
    await screen.findByLabelText('Name');

    await fillAndSubmit();

    expect(await screen.findByText('Name must be at most 100 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
  });
});

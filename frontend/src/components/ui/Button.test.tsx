import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button.tsx';

describe('Button', () => {
  it('is a normal button by default, not a form submit', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  it('calls onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('while loading is marked busy and unavailable, ignores clicks, but keeps focus', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Book now
      </Button>,
    );

    const button = screen.getByRole('button', { name: /book now/i });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    // Not natively disabled: browsers move focus off a button that becomes disabled.
    expect(button).not.toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('while loading blocks form submission by click and by Enter (no double submit)', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Email" />
        <Button type="submit" loading>
          Log in
        </Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    await userEvent.type(screen.getByLabelText('Email'), 'a{Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a plain disabled button is still natively disabled', () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});

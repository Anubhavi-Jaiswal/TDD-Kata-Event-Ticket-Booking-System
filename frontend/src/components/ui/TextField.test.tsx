import { render, screen } from '@testing-library/react';
import { TextField } from './TextField.tsx';

describe('TextField', () => {
  it('labels the input', () => {
    render(<TextField label="Email" name="email" />);
    expect(screen.getByLabelText('Email')).toHaveAttribute('name', 'email');
  });

  it('shows an error, marks the input invalid and links the message to it', () => {
    render(<TextField label="Email" name="email" error="Enter a valid email" />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid email');
  });

  it('describes the input with its hint when there is no error', () => {
    render(<TextField label="Password" name="password" hint="At least 8 characters" />);

    const input = screen.getByLabelText('Password');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).toHaveAccessibleDescription('At least 8 characters');
  });

  it('forwards its ref so form libraries can register it', () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<TextField label="Name" name="name" ref={ref} />);
    expect(ref.current).toBe(screen.getByLabelText('Name'));
  });
});

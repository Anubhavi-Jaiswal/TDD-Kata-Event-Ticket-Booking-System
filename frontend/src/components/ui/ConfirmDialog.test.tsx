import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from './ConfirmDialog.tsx';

const base = {
  open: true,
  title: 'Cancel this booking?',
  message: '2 tickets for Jazz Night will be released.',
  confirmLabel: 'Yes, cancel booking',
  cancelLabel: 'Keep booking',
};

describe('ConfirmDialog', () => {
  it('shows the question and both choices', () => {
    render(<ConfirmDialog {...base} onConfirm={vi.fn()} onCancel={vi.fn()} />);

    expect(
      screen.getByRole('dialog', { name: 'Cancel this booking?' }),
    ).toHaveAccessibleDescription('2 tickets for Jazz Night will be released.');
    expect(screen.getByRole('button', { name: 'Yes, cancel booking' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep booking' })).toBeInTheDocument();
  });

  it('focuses the safe choice first, so Enter does not destroy anything', () => {
    render(<ConfirmDialog {...base} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Keep booking' })).toHaveFocus();
  });

  it('calls onConfirm or onCancel', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...base} onConfirm={onConfirm} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole('button', { name: 'Keep booking' }));
    expect(onCancel).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel booking' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('while busy, disables both choices and ignores Escape', async () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog {...base} busy onConfirm={vi.fn()} onCancel={onCancel} />);

    expect(screen.getByRole('button', { name: /yes, cancel booking/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Keep booking' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });
});

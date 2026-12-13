import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './ToastContext.tsx';

function Trigger() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success('Booked 2 tickets')}>ok</button>
      <button onClick={() => toast.error('Not enough seats available: 1 left')}>fail</button>
    </>
  );
}

function setup() {
  render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  );
}

describe('toasts', () => {
  it('announces success politely and errors assertively', async () => {
    setup();

    await userEvent.click(screen.getByRole('button', { name: 'ok' }));
    await userEvent.click(screen.getByRole('button', { name: 'fail' }));

    expect(screen.getByRole('status')).toHaveTextContent('Booked 2 tickets');
    expect(screen.getByRole('alert')).toHaveTextContent('Not enough seats available: 1 left');
  });

  it('can be dismissed', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'ok' }));

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

    expect(screen.queryByText('Booked 2 tickets')).not.toBeInTheDocument();
  });

  it('disappears on its own after a few seconds', () => {
    vi.useFakeTimers();
    try {
      setup();
      act(() => screen.getByRole('button', { name: 'ok' }).click());
      expect(screen.getByText('Booked 2 tickets')).toBeInTheDocument();

      act(() => vi.advanceTimersByTime(5_000));

      expect(screen.queryByText('Booked 2 tickets')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('throws a clear error when used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger />)).toThrow('useToast must be used inside <ToastProvider>');
  });
});

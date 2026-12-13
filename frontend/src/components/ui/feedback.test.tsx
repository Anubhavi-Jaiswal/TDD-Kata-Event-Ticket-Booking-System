import { render, screen } from '@testing-library/react';
import { Badge } from './Badge.tsx';
import { EmptyState } from './EmptyState.tsx';
import { Spinner } from './Spinner.tsx';

describe('small UI pieces', () => {
  it('Spinner is announced with its label', () => {
    render(<Spinner label="Loading events" />);
    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument();
  });

  it('EmptyState shows a heading, text and an optional action', () => {
    render(
      <EmptyState
        title="No events match"
        description="Try a wider date range."
        action={<button>Clear filters</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No events match' })).toBeInTheDocument();
    expect(screen.getByText('Try a wider date range.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('Badge renders its text', () => {
    render(<Badge tone="success">Confirmed</Badge>);
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });
});

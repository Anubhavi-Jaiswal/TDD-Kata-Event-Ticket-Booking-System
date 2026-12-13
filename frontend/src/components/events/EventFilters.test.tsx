/**
 * The collapsible part of the filters (phones only). jsdom applies no CSS, so these tests
 * check the toggle's state and the panel's `hidden` class (removed from `sm` up by
 * `sm:contents`); the real layout is checked in the browser.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EMPTY_FILTERS } from '../../utils/eventQuery.ts';
import { EventFiltersForm } from './EventFilters.tsx';

const toggle = () => screen.getByRole('button', { name: /filters/i });
const panel = () => document.getElementById(toggle().getAttribute('aria-controls')!)!;

describe('EventFiltersForm on small screens', () => {
  it('collapses the extra filters by default, keeping the name search visible', () => {
    render(<EventFiltersForm initial={EMPTY_FILTERS} onApply={() => {}} />);

    expect(toggle()).toHaveAccessibleName('More filters');
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(panel()).toHaveClass('hidden');
    expect(panel()).toContainElement(screen.getByLabelText('Venue'));
    expect(panel()).not.toContainElement(screen.getByLabelText('Search events'));
  });

  it('opens and closes', async () => {
    render(<EventFiltersForm initial={EMPTY_FILTERS} onApply={() => {}} />);

    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(toggle()).toHaveAccessibleName('Fewer filters');
    expect(panel()).not.toHaveClass('hidden');

    await userEvent.click(toggle());
    expect(panel()).toHaveClass('hidden');
  });

  it('starts open, with a count, when extra filters are applied', () => {
    render(
      <EventFiltersForm
        initial={{ ...EMPTY_FILTERS, name: 'jazz', category: 'MUSIC', maxPrice: '900' }}
        onApply={() => {}}
      />,
    );

    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(toggle()).toHaveAccessibleName('Fewer filters (2 active)');
  });

  it('reopens to show a validation error in a collapsed field', async () => {
    const onApply = vi.fn();
    render(<EventFiltersForm initial={EMPTY_FILTERS} onApply={onApply} />);
    await userEvent.click(toggle());
    await userEvent.type(screen.getByLabelText('Min price'), '-5');
    await userEvent.click(toggle());

    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(onApply).not.toHaveBeenCalled();
    expect(panel()).not.toHaveClass('hidden');
    expect(screen.getByLabelText('Min price')).toHaveAccessibleDescription(
      'Price cannot be negative',
    );
  });

  it('hides the toggle from sm up, where every filter shows', () => {
    render(<EventFiltersForm initial={EMPTY_FILTERS} onApply={() => {}} />);

    expect(toggle()).toHaveClass('sm:hidden');
    expect(panel()).toHaveClass('sm:contents');
  });
});

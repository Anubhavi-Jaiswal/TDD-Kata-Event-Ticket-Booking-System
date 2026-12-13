import { Search, SlidersHorizontal } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { CATEGORIES } from '../../types/api.ts';
import { CATEGORY_LABELS } from '../../utils/categories.ts';
import { cx } from '../../utils/cx.ts';
import {
  EMPTY_FILTERS,
  validateFilters,
  type EventFilters as Filters,
} from '../../utils/eventQuery.ts';
import { Button } from '../ui/Button.tsx';
import { fieldClasses, TextField } from '../ui/TextField.tsx';

/** Filters behind the "More filters" toggle on phones: everything but the name. */
const EXTRA_FIELDS = ['venue', 'category', 'from', 'to', 'minPrice', 'maxPrice'] as const;

const sameFilters = (a: Filters, b: Filters) =>
  (Object.keys(EMPTY_FILTERS) as Array<keyof Filters>).every((key) => a[key] === b[key]);

/**
 * The search form. It keeps its own draft until submitted, and resets the draft when the
 * applied filters change from outside ("Clear filters", back/forward). It is never
 * remounted for that, so the focused field keeps focus after a search.
 */
export function EventFiltersForm({
  initial,
  onApply,
}: {
  initial: Filters;
  onApply: (filters: Filters) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof Filters, string>>>({});
  const activeExtras = EXTRA_FIELDS.filter((key) => initial[key] !== '').length;
  // Phones only: start open if any hidden filter is applied, so nothing applied is hidden.
  const [expanded, setExpanded] = useState(activeExtras > 0);
  const panelId = useId();

  // Adjust state while rendering when the prop changes (React's recommended alternative
  // to an effect): https://react.dev/learn/you-might-not-need-an-effect
  const [applied, setApplied] = useState(initial);
  if (!sameFilters(applied, initial)) {
    setApplied(initial);
    setDraft(initial);
    setErrors({});
    if (activeExtras > 0) setExpanded(true);
  }
  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFilters(draft);
    setErrors(found);
    if (EXTRA_FIELDS.some((key) => found[key])) setExpanded(true);
    if (Object.keys(found).length === 0)
      onApply({ ...draft, name: draft.name.trim(), venue: draft.venue.trim() });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      role="search"
      className="rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextField
          label="Search events"
          placeholder="Name, e.g. jazz"
          value={draft.name}
          onChange={set('name')}
          maxLength={100}
          className="sm:col-span-2"
        />
        <Button
          variant="secondary"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((open) => !open)}
          className="sm:hidden"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {expanded ? 'Fewer filters' : 'More filters'}
          {activeExtras > 0 && ` (${activeExtras} active)`}
        </Button>
        {/* `contents` lets these fields sit in the parent grid; on phones they collapse. */}
        <div id={panelId} className={cx(expanded ? 'contents' : 'hidden', 'sm:contents')}>
          <TextField
            label="Venue"
            placeholder="Any venue"
            value={draft.venue}
            onChange={set('venue')}
            maxLength={100}
          />
          <div>
            <label htmlFor="filter-category" className="mb-1.5 block text-sm font-medium">
              Category
            </label>
            <select
              id="filter-category"
              value={draft.category}
              onChange={set('category')}
              className={cx(fieldClasses, 'border-line')}
            >
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <TextField
            label="From"
            type="date"
            value={draft.from}
            onChange={set('from')}
            error={errors.from}
          />
          <TextField
            label="To"
            type="date"
            value={draft.to}
            onChange={set('to')}
            error={errors.to}
          />
          <TextField
            label="Min price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="₹ 0"
            value={draft.minPrice}
            onChange={set('minPrice')}
            error={errors.minPrice}
          />
          <TextField
            label="Max price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="Any"
            value={draft.maxPrice}
            onChange={set('maxPrice')}
            error={errors.maxPrice}
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            setDraft(EMPTY_FILTERS);
            setErrors({});
            onApply(EMPTY_FILTERS);
          }}
        >
          Reset
        </Button>
        <Button type="submit">
          <Search className="size-4" aria-hidden="true" />
          Search
        </Button>
      </div>
    </form>
  );
}

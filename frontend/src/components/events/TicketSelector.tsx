import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';

/**
 * Quantity stepper. The +/- buttons and typed input are both clamped to 1..max; a typed
 * value is applied when the field loses focus or Enter is pressed.
 */
export function TicketSelector({
  value,
  max,
  onChange,
  disabled,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  // What the user is typing, or null when not editing (then the field shows `value`).
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (n: number) => Math.min(Math.max(Number.isFinite(n) ? Math.trunc(n) : 1, 1), max);
  const commit = () => {
    if (draft === null) return;
    onChange(clamp(Number(draft)));
    setDraft(null);
  };

  const step =
    'grid size-10 place-items-center rounded-xl border border-line bg-card text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-card';

  return (
    <div>
      <label htmlFor="ticket-quantity" className="mb-1.5 block text-sm font-medium">
        Tickets
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={step}
          aria-label="Remove a ticket"
          disabled={disabled || value <= 1}
          onClick={() => onChange(value - 1)}
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
          id="ticket-quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={draft ?? String(value)}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
          }}
          className="h-10 w-16 rounded-xl border border-line bg-card text-center font-semibold [appearance:textfield] focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          className={step}
          aria-label="Add a ticket"
          disabled={disabled || value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

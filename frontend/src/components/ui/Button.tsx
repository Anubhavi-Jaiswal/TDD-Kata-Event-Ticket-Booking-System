import type { ButtonHTMLAttributes, MouseEvent, Ref } from 'react';
import { cx } from '../../utils/cx.ts';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary:
    'bg-accent text-white hover:bg-accent-hover disabled:bg-accent/50 aria-disabled:bg-accent/50',
  secondary:
    'bg-card text-ink border border-line hover:bg-subtle disabled:text-muted aria-disabled:text-muted',
  ghost: 'text-ink hover:bg-subtle disabled:text-muted aria-disabled:text-muted',
  danger:
    'bg-danger text-white hover:bg-danger/90 disabled:bg-danger/50 aria-disabled:bg-danger/50',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /**
   * Shows a spinner and makes the button unavailable until the action finishes. Uses
   * aria-disabled rather than `disabled`: browsers move focus off a button that becomes
   * disabled, which would lose a keyboard user's place mid-action.
   */
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  onClick,
  ...rest
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    // Cancelling the click also stops a form submit, including the one that Enter in a
    // text field triggers (implicit submission clicks the form's submit button).
    if (loading) return event.preventDefault();
    onClick?.(event);
  }

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors',
        'disabled:cursor-not-allowed aria-disabled:cursor-wait',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
      {children}
    </button>
  );
}

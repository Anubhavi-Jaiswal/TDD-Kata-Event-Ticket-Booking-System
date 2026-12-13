/** Display currency (docs/BLUEPRINT.md D-17). The API never sends a currency of its own. */
export const CURRENCY = 'INR';

const formatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an API money string ("1499.00") for display. Converting to a number here is safe:
 * values have at most 8 integer digits and 2 decimals, far inside a double's exact range,
 * and the number is only displayed, never used in arithmetic that is sent back.
 */
export function formatMoney(amount: string): string {
  return formatter.format(Number(amount));
}

/** Ticket prices: a free event reads "Free" rather than "₹0.00". */
export function formatPrice(amount: string): string {
  return Number(amount) === 0 ? 'Free' : formatMoney(amount);
}

/**
 * price × quantity as an API-style decimal string, computed in whole paise so no
 * floating-point cents appear ("1499.50" × 3 = "4498.50"). The server computes the real total.
 */
export function multiplyMoney(amount: string, quantity: number): string {
  const paise = Math.round(Number(amount) * 100) * quantity;
  return (paise / 100).toFixed(2);
}

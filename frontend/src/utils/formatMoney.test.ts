import { formatMoney, formatPrice } from './formatMoney.ts';

describe('formatMoney', () => {
  it('formats API decimal strings as Indian rupees with two decimals', () => {
    expect(formatMoney('49.9')).toBe('₹49.90');
    expect(formatMoney('1499.00')).toBe('₹1,499.00');
  });

  it('uses Indian digit grouping for large amounts', () => {
    expect(formatMoney('1250000.50')).toBe('₹12,50,000.50');
  });

  it('shows zero as an amount, for totals', () => {
    expect(formatMoney('0.00')).toBe('₹0.00');
  });
});

describe('formatPrice (ticket prices)', () => {
  it('shows a zero ticket price as Free', () => {
    expect(formatPrice('0.00')).toBe('Free');
    expect(formatPrice('0')).toBe('Free');
  });

  it('formats other prices like formatMoney', () => {
    expect(formatPrice('799.00')).toBe('₹799.00');
  });
});

import { multiplyMoney } from './formatMoney.ts';

describe('multiplyMoney', () => {
  it('avoids floating-point cents', () => {
    // 0.1 * 3 in floating point is 0.30000000000000004
    expect(multiplyMoney('0.10', 3)).toBe('0.30');
    expect(multiplyMoney('19.99', 3)).toBe('59.97');
  });

  it('handles free tickets and the largest booking', () => {
    expect(multiplyMoney('0.00', 10)).toBe('0.00');
    expect(multiplyMoney('99999999.99', 10)).toBe('999999999.90');
  });

  it('accepts prices with fewer decimals', () => {
    expect(multiplyMoney('1499.5', 3)).toBe('4498.50');
    expect(multiplyMoney('500', 2)).toBe('1000.00');
  });
});

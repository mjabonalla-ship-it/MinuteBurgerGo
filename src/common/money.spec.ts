import { formatCents, toCents } from './money.js';

describe('money', () => {
  it('reads DECIMAL strings into integer cents', () => {
    expect(toCents('99.00')).toBe(9900);
    expect(toCents('0.10')).toBe(10);
    expect(toCents('119.5')).toBe(11950);
    expect(toCents('49')).toBe(4900);
  });

  it('avoids float drift when summing', () => {
    // 0.1 + 0.2 in floats is 0.30000000000000004
    expect(formatCents(toCents('0.10') + toCents('0.20'))).toBe('0.30');
  });

  it('formats cents as a DECIMAL(10,2) string', () => {
    expect(formatCents(36600)).toBe('366.00');
    expect(formatCents(5)).toBe('0.05');
    expect(formatCents(0)).toBe('0.00');
  });

  it('rejects values that are not money', () => {
    expect(() => toCents('abc')).toThrow();
    expect(() => toCents('1.234')).toThrow();
    expect(() => toCents('-1.00')).toThrow();
  });
});

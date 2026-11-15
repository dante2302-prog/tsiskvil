import { describe, expect, it } from 'vitest';
import { roundPayrollAmount } from './payrollAmounts';

describe('manual payroll persistence rounding', () => {
  it('rounds manually entered bonuses to two decimals', () => {
    expect(roundPayrollAmount(12.345)).toBe(12.35);
  });
  it('rounds deductions and floating-point sums to two decimals', () => {
    expect(roundPayrollAmount(0.1 + 0.2)).toBe(0.3);
    expect(roundPayrollAmount(123.456)).toBe(123.46);
  });
});
import { describe, it, expect } from 'vitest';
import { monthlyWorkingHours } from './monthlyWorkingHours';
import { calculateHourlyRate } from './financialCalculations';

describe('monthlyWorkingHours', () => {
  it('fixed method is always 160', () => expect(monthlyWorkingHours(2026, 7, 'fixed_160')).toBe(160));
  it('calendar: July 2026 has 23 weekdays = 184h', () => expect(monthlyWorkingHours(2026, 7, 'calendar_month')).toBe(184));
  it('calendar: October 2026 has 22 weekdays = 176h', () => expect(monthlyWorkingHours(2026, 10, 'calendar_month')).toBe(176));
  it('weekday holiday removes 8h', () => expect(monthlyWorkingHours(2026, 10, 'calendar_month', ['2026-10-14'])).toBe(168));
  it('weekend holiday changes nothing', () => expect(monthlyWorkingHours(2026, 10, 'calendar_month', ['2026-10-17'])).toBe(176));
  it('1000 GEL: 6.25 fixed vs 5.68 at 176h', () => {
    expect(calculateHourlyRate(1000, 160)).toBeCloseTo(6.25, 2);
    expect(calculateHourlyRate(1000, 176)).toBeCloseTo(5.68, 2);
  });
});

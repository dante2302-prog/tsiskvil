import { describe, expect, it } from 'vitest';
import { calculateIncomeTax, calculatePensionContribution, calculateHourlyRate, calculateOvertimeBonus, calculateFullPayroll, calculateWorkedHours, calculateNetSalary } from './financialCalculations';

describe('financial calculations: existing payroll rules', () => {
  it('taxes positive income at 20%', () => expect(calculateIncomeTax(1000)).toBe(200));
  it('employee and employer each contribute 2%', () => {
    const pension = calculatePensionContribution(1000);
    expect(pension.employeeContribution).toBe(20);
    expect(pension.employerContribution).toBe(20);
  });
  it('pension applies the current monthly cap', () => expect(calculatePensionContribution(6000).employeeContribution).toBe(100));
  it('normal overtime pays 1.25 times salary / 160', () => expect(calculateOvertimeBonus(2, calculateHourlyRate(1600))).toBe(25));
  it('holiday overtime supports a 1.5 multiplier', () => expect(calculateOvertimeBonus(2, 10, 1.5)).toBe(30));
  it('weighted holiday hours are not multiplied twice in payroll', () => {
    const pay = calculateFullPayroll({ baseSalary: 1600, holidayOvertimeHours: 3, hasPension: false });
    expect(pay.totalBonuses).toBe(30);
    expect(pay.incomeTax).toBe(326);
    expect(pay.netSalary).toBe(1304);
  });
  it('full payroll taxes income after employee pension', () => {
    const pay = calculateFullPayroll({ baseSalary: 1000 });
    expect(pay.pensionEmployee).toBe(20);
    expect(pay.pensionEmployer).toBe(20);
    expect(pay.incomeTax).toBe(196);
    expect(pay.netSalary).toBe(784);
  });
  it('zero inputs produce zero payroll', () => expect(calculateFullPayroll({ baseSalary: 0 }).netSalary).toBe(0));
  it('nonpositive tax bases are not taxed', () => {
    expect(calculateIncomeTax(0)).toBe(0);
    expect(calculateIncomeTax(-100)).toBe(0);
  });
  it('nonpositive monthly hours do not divide by zero', () => {
    expect(calculateHourlyRate(1600, 0)).toBe(0);
    expect(calculateHourlyRate(1600, -1)).toBe(0);
  });
  it('documents existing signed adjustment behavior without changing business logic', () => {
    expect(calculateOvertimeBonus(-2, 10)).toBe(-25);
    expect(calculatePensionContribution(-100).employeeContribution).toBe(-2);
    expect(calculateNetSalary(0, 0, 100)).toBe(-100);
  });
  it('elapsed hours preserve partial hours', () => expect(calculateWorkedHours('09:00', '19:30')).toBe(10.5));
});
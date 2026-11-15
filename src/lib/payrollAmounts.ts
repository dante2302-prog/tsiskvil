/** Round only persisted amounts; salary calculation formulas remain unchanged. */
export const roundPayrollAmount = (amount: number) =>
  Math.round((amount + Number.EPSILON) * 100) / 100;
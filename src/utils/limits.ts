// Upper bounds for user-entered figures. APRs above 100% and amounts above
// $10M are almost always typos (2499 instead of 24.99), and the caps keep
// every simulated balance well inside the range of a finite double.
export const MAX_APR = 100;
export const MAX_AMOUNT = 10_000_000;

export function isWithinRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export interface MonthlyAllocation {
  availablePool: number;
  requestedSavings: number;
  fundedSavings: number;
  extraForDebt: number;
}

function nonNegativeFiniteOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

/**
 * Splits the modeled monthly extra-money pool between user-requested savings
 * and debt payments. Invalid or out-of-domain values are treated as zero so
 * corrupted persisted data can never increase the modeled allocation.
 *
 * Non-finite values, including a pool that overflowed to Infinity, are
 * rejected on purpose rather than clamped: every input feeding the pool is
 * capped at MAX_AMOUNT (src/utils/limits.ts), so Infinity can only come from
 * bad data. Large finite values pass through unchanged.
 */
export function splitMonthlyAllocation(
  availablePool: unknown,
  requestedSavings: unknown
): MonthlyAllocation {
  const safePool = nonNegativeFiniteOrZero(availablePool);
  const safeRequest = nonNegativeFiniteOrZero(requestedSavings);
  const fundedSavings = Math.min(safeRequest, safePool);

  return {
    availablePool: safePool,
    requestedSavings: safeRequest,
    fundedSavings,
    extraForDebt: Math.max(0, safePool - fundedSavings),
  };
}

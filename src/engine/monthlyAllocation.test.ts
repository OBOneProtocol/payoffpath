import { describe, expect, it } from "vitest";
import { splitMonthlyAllocation } from "./monthlyAllocation";
import { MAX_AMOUNT } from "../utils/limits";

describe("splitMonthlyAllocation", () => {
  it("leaves the full pool available for debt when savings are zero", () => {
    expect(splitMonthlyAllocation(125, 0)).toEqual({
      availablePool: 125,
      requestedSavings: 0,
      fundedSavings: 0,
      extraForDebt: 125,
    });
  });

  it("splits an exact savings request from the pool", () => {
    expect(splitMonthlyAllocation(125, 40)).toEqual({
      availablePool: 125,
      requestedSavings: 40,
      fundedSavings: 40,
      extraForDebt: 85,
    });
  });

  it("caps funded savings at the pool and leaves no extra for debt", () => {
    expect(splitMonthlyAllocation(40, 125)).toEqual({
      availablePool: 40,
      requestedSavings: 125,
      fundedSavings: 40,
      extraForDebt: 0,
    });
  });

  it("does not fund savings or debt from an empty pool", () => {
    expect(splitMonthlyAllocation(0, 40)).toEqual({
      availablePool: 0,
      requestedSavings: 40,
      fundedSavings: 0,
      extraForDebt: 0,
    });
  });

  it.each([
    { pool: Number.NaN, savings: 40, expectedPool: 0, expectedRequest: 40 },
    { pool: Number.POSITIVE_INFINITY, savings: 40, expectedPool: 0, expectedRequest: 40 },
    { pool: -1, savings: 40, expectedPool: 0, expectedRequest: 40 },
    { pool: 100, savings: Number.NaN, expectedPool: 100, expectedRequest: 0 },
    { pool: 100, savings: Number.NEGATIVE_INFINITY, expectedPool: 100, expectedRequest: 0 },
    { pool: 100, savings: -1, expectedPool: 100, expectedRequest: 0 },
    { pool: "invalid", savings: 40, expectedPool: 0, expectedRequest: 40 },
  ])(
    "treats invalid inputs $pool / $savings as zero",
    ({ pool, savings, expectedPool, expectedRequest }) => {
      const result = splitMonthlyAllocation(pool, savings);

      expect(result.availablePool).toBe(expectedPool);
      expect(result.requestedSavings).toBe(expectedRequest);
      expect(result.fundedSavings).toBeLessThanOrEqual(result.availablePool);
      expect(result.fundedSavings + result.extraForDebt).toBe(result.availablePool);
    }
  );

  it("keeps a large finite pool instead of dropping it to zero", () => {
    const pool = MAX_AMOUNT * 1000;
    expect(splitMonthlyAllocation(pool, MAX_AMOUNT)).toEqual({
      availablePool: pool,
      requestedSavings: MAX_AMOUNT,
      fundedSavings: MAX_AMOUNT,
      extraForDebt: pool - MAX_AMOUNT,
    });
  });

  it("rejects a pool that overflowed to Infinity rather than modeling it", () => {
    const overflowed = Number.MAX_VALUE * 2;
    expect(overflowed).toBe(Number.POSITIVE_INFINITY);
    expect(splitMonthlyAllocation(overflowed, 0).extraForDebt).toBe(0);
  });
});

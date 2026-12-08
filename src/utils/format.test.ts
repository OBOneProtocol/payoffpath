import { describe, expect, it } from "vitest";
import { formatCurrency, formatCurrencyPrecise, formatProjectedDate, NOT_AVAILABLE } from "./format";

describe("formatProjectedDate", () => {
  it("advances from a month-end date without skipping the target calendar month", () => {
    const januaryMonthEnd = new Date(2026, 0, 31, 12);

    expect(formatProjectedDate(1, januaryMonthEnd)).toBe("February 2026");
    expect(formatProjectedDate(13, januaryMonthEnd)).toBe("February 2027");
  });
});

describe("currency formatting", () => {
  it.each([Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN])(
    "shows a placeholder instead of a broken amount for %s",
    (value) => {
      expect(formatCurrency(value)).toBe(NOT_AVAILABLE);
      expect(formatCurrencyPrecise(value)).toBe(NOT_AVAILABLE);
    }
  );

  it("still formats the largest accepted amount", () => {
    expect(formatCurrency(10_000_000)).toBe("$10,000,000");
    expect(formatCurrencyPrecise(10_000_000)).toBe("$10,000,000.00");
  });
});

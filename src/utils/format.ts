// Shown instead of "$∞" or "$NaN" if a non-finite value ever reaches the UI.
export const NOT_AVAILABLE = "—";

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCurrencyPrecise(value: number): string {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

/** Converts a 1-indexed month count into a human "X years, Y months" phrase. */
export function formatMonthSpan(totalMonths: number): string {
  if (totalMonths <= 0) return "already debt-free";
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (months > 0 || years === 0) parts.push(`${months} month${months === 1 ? "" : "s"}`);
  return parts.join(", ");
}

/** Projects a target payoff month without carrying a month-end day overflow. */
export function formatProjectedDate(monthsFromNow: number, fromDate: Date = new Date()): string {
  const date = new Date(fromDate.getFullYear(), fromDate.getMonth() + monthsFromNow, 1);
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(date);
}

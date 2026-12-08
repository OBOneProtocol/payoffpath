import type { Debt, MonthSnapshot, PayoffPlan, PayoffStrategy, BalanceTransferOffer } from "./types";

const MAX_MONTHS = 1200; // 100-year safety cap so an under-funded plan can't loop forever
export const MAX_PROMO_MONTHS = 120; // Offers beyond 10 years are outside this planner's useful domain.

/** Monthly periodic rate from an annual percentage rate. */
function monthlyRate(apr: number): number {
  return apr / 100 / 12;
}

/**
 * Orders debts for a given strategy. Order is fixed at the start of the
 * simulation (the common, predictable approach): avalanche sorts by
 * highest APR first (minimizes total interest); snowball sorts by
 * smallest balance first (maximizes early "wins" for motivation).
 */
export function orderDebts(debts: Debt[], strategy: PayoffStrategy): Debt[] {
  const copy = [...debts];
  if (strategy === "avalanche") {
    return copy.sort((a, b) => b.apr - a.apr || a.balance - b.balance);
  }
  return copy.sort((a, b) => a.balance - b.balance || b.apr - a.apr);
}

/**
 * Simulates a month-by-month payoff plan.
 *
 * @param debts        Starting debts. Balances/APRs must be >= 0.
 * @param strategy     "avalanche" (highest APR first) or "snowball" (smallest balance first).
 * @param extraPerMonth Additional money, beyond all minimum payments, applied to the
 *                       lead debt each month (e.g. money freed from a subscription audit).
 */
export function simulatePayoff(
  debts: Debt[],
  strategy: PayoffStrategy,
  extraPerMonth: number = 0
): PayoffPlan {
  if (
    debts.some(
      (d) =>
        !Number.isFinite(d.balance) ||
        !Number.isFinite(d.apr) ||
        !Number.isFinite(d.minPayment) ||
        d.balance < 0 ||
        d.apr < 0 ||
        d.minPayment < 0
    ) ||
    !Number.isFinite(extraPerMonth) ||
    extraPerMonth < 0
  ) {
    throw new Error("Debt values and extra payment must be finite and non-negative.");
  }

  // Keep unpaid accrued interest separate from principal so capped,
  // negative-amortizing plans report only cash actually disbursed as paid.
  const order = orderDebts(debts, strategy).map((d) => ({ ...d, unpaidInterest: 0 }));
  const minimumBudget = order
    .filter((debt) => debt.balance > 0.005)
    .reduce((sum, debt) => sum + debt.minPayment, 0);
  const months: MonthSnapshot[] = [];
  let totalInterestPaid = 0;
  let totalPaid = 0;
  let month = 0;

  while (order.some((d) => d.balance > 0.005) && month < MAX_MONTHS) {
    month += 1;
    let budgetAvailable = minimumBudget + extraPerMonth;
    let totalInterestThisMonth = 0;
    let totalPrincipalThisMonth = 0;
    const perDebt: MonthSnapshot["perDebt"] = {};

    // Step 1: accrue interest on every active debt.
    for (const debt of order) {
      if (debt.balance <= 0) {
        perDebt[debt.id] = { balance: 0, interestPaid: 0, principalPaid: 0 };
        continue;
      }
      const interest = debt.balance * monthlyRate(debt.apr);
      debt.balance += interest;
      debt.unpaidInterest += interest;
      perDebt[debt.id] = { balance: debt.balance, interestPaid: 0, principalPaid: 0 };
    }

    const applyPayment = (debt: (typeof order)[number], requested: number) => {
      const applied = Math.min(requested, debt.balance);
      const interestPaid = Math.min(applied, debt.unpaidInterest);
      const principalPaid = applied - interestPaid;

      debt.balance = Math.max(0, debt.balance - applied);
      debt.unpaidInterest = Math.max(0, debt.unpaidInterest - interestPaid);
      budgetAvailable -= applied;
      totalInterestThisMonth += interestPaid;
      totalPrincipalThisMonth += principalPaid;
      perDebt[debt.id].interestPaid += interestPaid;
      perDebt[debt.id].principalPaid += principalPaid;
      perDebt[debt.id].balance = debt.balance;
    };

    // Step 2: give every active debt up to its scheduled minimum.
    for (const debt of order) {
      if (debt.balance <= 0) continue;
      applyPayment(debt, Math.min(debt.minPayment, budgetAvailable));
    }

    // Step 3: waterfall the extra payment, paid-off minimums, and any minimum
    // overshoot onto the strategy's next active target within the same month.
    for (const debt of order) {
      if (budgetAvailable <= 0) break;
      if (debt.balance <= 0) continue;
      applyPayment(debt, budgetAvailable);
    }

    totalInterestPaid += totalInterestThisMonth;
    totalPaid += totalInterestThisMonth + totalPrincipalThisMonth;

    months.push({
      month,
      totalBalance: order.reduce((sum, d) => sum + d.balance, 0),
      totalInterestPaidThisMonth: totalInterestThisMonth,
      totalPrincipalPaidThisMonth: totalPrincipalThisMonth,
      perDebt,
    });
  }

  return {
    strategy,
    months,
    payoffMonth: month,
    isComplete: !order.some((debt) => debt.balance > 0.005),
    totalInterestPaid,
    totalPaid,
  };
}

/**
 * Compares a balance transfer offer against staying put, using simple
 * breakeven math: total cost of the transfer (fee + promo-period interest +
 * post-promo interest until the transferred amount is paid off at the same
 * monthly payment) versus the cost of leaving the amount on its current APR.
 */
export function balanceTransferBreakeven(
  transferAmount: number,
  currentApr: number,
  monthlyPayment: number,
  offer: BalanceTransferOffer
): { monthsToBreakeven: number | null; interestSavedAtPromoEnd: number; feeCost: number } {
  if (
    !Number.isFinite(transferAmount) ||
    !Number.isFinite(currentApr) ||
    !Number.isFinite(monthlyPayment) ||
    !Number.isFinite(offer.feePercent) ||
    !Number.isFinite(offer.promoApr) ||
    !Number.isFinite(offer.postPromoApr) ||
    transferAmount <= 0 ||
    currentApr < 0 ||
    monthlyPayment <= 0 ||
    offer.feePercent < 0 ||
    offer.promoApr < 0 ||
    offer.postPromoApr < 0
  ) {
    throw new Error("Balance-transfer amounts and rates must be finite and non-negative.");
  }
  if (!Number.isInteger(offer.promoMonths) || offer.promoMonths < 1 || offer.promoMonths > MAX_PROMO_MONTHS) {
    throw new Error(`Promo months must be a whole number between 1 and ${MAX_PROMO_MONTHS}.`);
  }

  const feeCost = transferAmount * (offer.feePercent / 100);

  // Interest that would have accrued on the current card over the promo window.
  let stayBalance = transferAmount;
  let stayInterest = 0;
  for (let m = 0; m < offer.promoMonths && stayBalance > 0; m++) {
    const interest = stayBalance * monthlyRate(currentApr);
    stayInterest += interest;
    stayBalance = Math.max(0, stayBalance + interest - monthlyPayment);
  }

  // Interest on the transferred balance during the promo window (usually 0% APR).
  let transferBalance = transferAmount;
  let transferInterest = 0;
  for (let m = 0; m < offer.promoMonths && transferBalance > 0; m++) {
    const interest = transferBalance * monthlyRate(offer.promoApr);
    transferInterest += interest;
    transferBalance = Math.max(0, transferBalance + interest - monthlyPayment);
  }

  const interestSavedAtPromoEnd = stayInterest - transferInterest - feeCost;

  // Find the month within the promo window where cumulative savings turn positive.
  let cumulativeStay = 0;
  let cumulativeTransfer = feeCost;
  let sBal = transferAmount;
  let tBal = transferAmount;
  let breakevenMonth: number | null = null;
  for (let m = 1; m <= offer.promoMonths; m++) {
    const sInt = sBal * monthlyRate(currentApr);
    cumulativeStay += sInt;
    sBal = Math.max(0, sBal + sInt - monthlyPayment);

    const tInt = tBal * monthlyRate(offer.promoApr);
    cumulativeTransfer += tInt;
    tBal = Math.max(0, tBal + tInt - monthlyPayment);

    if (breakevenMonth === null && cumulativeTransfer <= cumulativeStay) {
      breakevenMonth = m;
    }
  }

  return { monthsToBreakeven: breakevenMonth, interestSavedAtPromoEnd, feeCost };
}

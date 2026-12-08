export interface Debt {
  id: string;
  name: string;
  balance: number; // current outstanding principal, in dollars
  apr: number; // annual percentage rate as a percent, e.g. 24.99
  minPayment: number; // required minimum monthly payment
}

export type PayoffStrategy = "avalanche" | "snowball";

export interface MonthSnapshot {
  month: number; // 1-indexed month number
  totalBalance: number;
  totalInterestPaidThisMonth: number;
  totalPrincipalPaidThisMonth: number;
  perDebt: Record<string, { balance: number; interestPaid: number; principalPaid: number }>;
}

export interface PayoffPlan {
  strategy: PayoffStrategy;
  months: MonthSnapshot[];
  payoffMonth: number; // number of months until every debt reaches 0
  isComplete: boolean; // false when a balance remains after the 100-year safety cap
  totalInterestPaid: number;
  totalPaid: number;
}

export interface BalanceTransferOffer {
  transferAmount: number;
  feePercent: number; // e.g. 3 for 3%
  promoApr: number; // usually 0
  promoMonths: number; // length of the promo window
  postPromoApr: number; // APR that applies after the promo window ends
}

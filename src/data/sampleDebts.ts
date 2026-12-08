import type { Debt } from "../engine/types";

/**
 * Sample data for demo mode only. Not connected to any real account —
 * purely illustrative so a new visitor can see the tool work instantly
 * without creating an account or entering real numbers.
 */
export const sampleDebts: Debt[] = [
  { id: "demo-card-a", name: "Retail Card", balance: 3000, apr: 26.99, minPayment: 90 },
  { id: "demo-card-b", name: "Travel Rewards Card", balance: 1200, apr: 12.0, minPayment: 40 },
  { id: "demo-card-c", name: "Main Credit Card", balance: 4212, apr: 19.4, minPayment: 150 },
];

export const sampleSubscriptions = [
  { id: "sub-1", name: "Streaming service (unused)", monthlyCost: 15.99, cancelled: false },
  { id: "sub-2", name: "Old gym membership", monthlyCost: 34.0, cancelled: false },
  { id: "sub-3", name: "Cloud storage tier (oversized)", monthlyCost: 9.99, cancelled: false },
  { id: "sub-4", name: "Duplicate music service", monthlyCost: 10.99, cancelled: false },
];

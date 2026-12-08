import { lazy, Suspense, useMemo, useState } from "react";
import "./App.css";
import { BalanceTransferCalculator } from "./components/BalanceTransferCalculator";
import { DebtManager } from "./components/DebtManager";
import { Disclaimer } from "./components/Disclaimer";
import { NegotiationScript } from "./components/NegotiationScript";
import { PlanAssistant } from "./components/PlanAssistant";
import { PlannerErrorBoundary } from "./components/PlannerErrorBoundary";
import { PayoffSummary } from "./components/PayoffSummary";
import { StrategyPicker } from "./components/StrategyPicker";
import { SubscriptionAudit, type Subscription } from "./components/SubscriptionAudit";
import { sampleDebts, sampleSubscriptions } from "./data/sampleDebts";
import { splitMonthlyAllocation } from "./engine/monthlyAllocation";
import { simulatePayoff } from "./engine/payoff";
import type { Debt, PayoffStrategy } from "./engine/types";
import { clearStoredData, useLocalStorageState } from "./hooks/useLocalStorageState";
import { formatCurrencyPrecise } from "./utils/format";
import { MAX_AMOUNT, MAX_APR } from "./utils/limits";

// Recharts is the heaviest dependency in the bundle; load it only once a
// visitor actually has debts to chart, instead of in the initial bundle.
const PayoffChart = lazy(() => import("./components/PayoffChart").then((m) => ({ default: m.PayoffChart })));

// Shape guards for localStorage content: if a value was corrupted or
// manually edited outside the app, fall back to a safe default instead of
// trusting an unexpected shape.
function isDebtArray(value: unknown): value is Debt[] {
  return (
    Array.isArray(value) &&
    value.every(
      (d) =>
        d &&
        typeof d === "object" &&
        typeof (d as Debt).id === "string" &&
        typeof (d as Debt).name === "string" &&
        (d as Debt).name.trim().length > 0 &&
        Number.isFinite((d as Debt).balance) &&
        (d as Debt).balance >= 0 &&
        (d as Debt).balance <= MAX_AMOUNT &&
        Number.isFinite((d as Debt).apr) &&
        (d as Debt).apr >= 0 &&
        (d as Debt).apr <= MAX_APR &&
        Number.isFinite((d as Debt).minPayment) &&
        (d as Debt).minPayment > 0 &&
        (d as Debt).minPayment <= MAX_AMOUNT
    )
  );
}

function isSubscriptionArray(value: unknown): value is Subscription[] {
  return (
    Array.isArray(value) &&
    value.every(
      (s) =>
        s &&
        typeof s === "object" &&
        typeof (s as Subscription).id === "string" &&
        typeof (s as Subscription).name === "string" &&
        (s as Subscription).name.trim().length > 0 &&
        Number.isFinite((s as Subscription).monthlyCost) &&
        (s as Subscription).monthlyCost > 0 &&
        (s as Subscription).monthlyCost <= MAX_AMOUNT &&
        typeof (s as Subscription).cancelled === "boolean"
    )
  );
}

function isPayoffStrategy(value: unknown): value is PayoffStrategy {
  return value === "avalanche" || value === "snowball";
}

function isAmountInRange(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_AMOUNT;
}

interface PlannerProps {
  onDeleteAllData: () => void;
  dataDeleted: boolean;
}

function Planner({ onDeleteAllData, dataDeleted }: PlannerProps) {
  const [debts, setDebts] = useLocalStorageState<Debt[]>("debts", [], isDebtArray);
  const [subscriptions, setSubscriptions] = useLocalStorageState<Subscription[]>("subscriptions", [], isSubscriptionArray);
  const [strategy, setStrategy] = useLocalStorageState<PayoffStrategy>("strategy", "avalanche", isPayoffStrategy);
  const [manualExtra, setManualExtra] = useLocalStorageState<number>(
    "manualExtra",
    0,
    isAmountInRange
  );
  const [monthlySavingsAllocation, setMonthlySavingsAllocation] =
    useLocalStorageState<number>(
      "monthlySavingsAllocation",
      0,
      isAmountInRange
    );
  const [isDemo, setIsDemo] = useState(debts.length === 0 && subscriptions.length === 0);
  const [demoSubscriptions, setDemoSubscriptions] = useState<Subscription[]>(() =>
    sampleSubscriptions.map((subscription) => ({ ...subscription }))
  );

  // Sample data is only shown, never saved. If the visitor already has saved
  // numbers, loading the sample must not put them at risk.
  const hasSavedData = debts.length > 0 || subscriptions.length > 0;
  const activeDebts = isDemo ? sampleDebts : debts;
  const activeSubscriptions = isDemo ? demoSubscriptions : subscriptions;

  const freedFromSubscriptions = activeSubscriptions
    .filter((s) => s.cancelled)
    .reduce((sum, s) => sum + s.monthlyCost, 0);
  const totalExtraPerMonth = manualExtra + freedFromSubscriptions;
  const monthlyAllocation = splitMonthlyAllocation(
    totalExtraPerMonth,
    monthlySavingsAllocation
  );

  const plan = useMemo(
    () => simulatePayoff(activeDebts, strategy, monthlyAllocation.extraForDebt),
    [activeDebts, strategy, monthlyAllocation.extraForDebt]
  );

  function loadSampleData() {
    setDemoSubscriptions(sampleSubscriptions.map((subscription) => ({ ...subscription })));
    setIsDemo(true);
  }

  function startFresh() {
    setIsDemo(false);
    setDebts([]);
    setSubscriptions([]);
    setManualExtra(0);
    setMonthlySavingsAllocation(0);
    setDemoSubscriptions(sampleSubscriptions.map((subscription) => ({ ...subscription })));
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-top">
          <h1 className="app-title">PayoffPath</h1>
          <div className="demo-controls">
            {isDemo && hasSavedData && (
              <button type="button" className="btn btn-secondary" onClick={() => setIsDemo(false)}>
                Back to my numbers
              </button>
            )}
            {isDemo && !hasSavedData && (
              <button type="button" className="btn btn-secondary" onClick={startFresh}>
                Start with my own numbers
              </button>
            )}
            {!isDemo && (
              <button type="button" className="btn btn-ghost" onClick={loadSampleData}>
                Load sample data
              </button>
            )}
          </div>
        </div>
        <p className="app-tagline">
          A free, no-account debt payoff planner. Compare strategies, find possible monthly
          savings, and prepare your next steps privately in your browser.
        </p>
        {dataDeleted && (
          <p className="field-hint" role="status">
            All PayoffPath data was deleted from this browser.
          </p>
        )}
        {isDemo && !hasSavedData && (
          <p className="field-hint" role="status">
            You're viewing sample data so you can try the tool instantly. Add your own debts to
            replace it, or use "Start with my own numbers" to clear the demo.
          </p>
        )}
        {isDemo && hasSavedData && (
          <p className="field-hint" role="status">
            You're viewing sample data. Your own numbers are still saved; use "Back to my numbers"
            to return to them.
          </p>
        )}
      </header>

      <DebtManager
        debts={activeDebts}
        onAdd={(debt) => {
          if (isDemo) setIsDemo(false);
          setDebts(debts.concat(debt));
        }}
        onRemove={(id) => {
          if (isDemo) return;
          setDebts(debts.filter((d) => d.id !== id));
        }}
      />

      <StrategyPicker
        strategy={strategy}
        onChange={setStrategy}
        extraPerMonth={manualExtra}
        onExtraChange={setManualExtra}
        monthlySavingsAllocation={monthlySavingsAllocation}
        onMonthlySavingsChange={setMonthlySavingsAllocation}
        extraPoolPerMonth={totalExtraPerMonth}
      />

      {activeDebts.length > 0 && (
        <>
          <PayoffSummary
            plan={plan}
            requestedMonthlySavings={monthlyAllocation.requestedSavings}
            fundedMonthlySavings={monthlyAllocation.fundedSavings}
          />
          <PlanAssistant
            debts={activeDebts}
            strategy={strategy}
            manualExtra={manualExtra}
            freedFromSubscriptions={freedFromSubscriptions}
            requestedMonthlySavings={monthlySavingsAllocation}
          />
          <Suspense fallback={<div className="card">Loading chart…</div>}>
            <PayoffChart plan={plan} />
          </Suspense>
        </>
      )}

      {freedFromSubscriptions > 0 && (
        <p className="freed-total" role="status">
          Including {formatCurrencyPrecise(freedFromSubscriptions)}/month freed from cancelled
          subscriptions below.
        </p>
      )}

      <SubscriptionAudit
        subscriptions={activeSubscriptions}
        onAdd={(subscription) => {
          if (isDemo) setIsDemo(false);
          setSubscriptions([...subscriptions, subscription]);
        }}
        onToggle={(id) => {
          if (isDemo) {
            setDemoSubscriptions(
              demoSubscriptions.map((subscription) =>
                subscription.id === id
                  ? { ...subscription, cancelled: !subscription.cancelled }
                  : subscription
              )
            );
            return;
          }
          setSubscriptions(
            subscriptions.map((subscription) =>
              subscription.id === id
                ? { ...subscription, cancelled: !subscription.cancelled }
                : subscription
            )
          );
        }}
        onRemove={(id) => {
          if (isDemo) {
            setDemoSubscriptions(demoSubscriptions.filter((subscription) => subscription.id !== id));
            return;
          }
          setSubscriptions(subscriptions.filter((subscription) => subscription.id !== id));
        }}
      />

      <NegotiationScript debts={activeDebts} />

      <BalanceTransferCalculator />

      <Disclaimer onDeleteAllData={onDeleteAllData} />
    </div>
  );
}

function App() {
  const [dataDeleted, setDataDeleted] = useState(false);
  // Bumped on delete so the planner and its error boundary remount from scratch.
  const [resetCount, setResetCount] = useState(0);

  function deleteAllData() {
    clearStoredData();
    setResetCount((n) => n + 1);
    setDataDeleted(true);
  }

  return (
    <PlannerErrorBoundary key={resetCount} onDeleteAllData={deleteAllData}>
      <Planner onDeleteAllData={deleteAllData} dataDeleted={dataDeleted} />
    </PlannerErrorBoundary>
  );
}

export default App;

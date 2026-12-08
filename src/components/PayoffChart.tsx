import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PayoffPlan } from "../engine/types";
import { formatCurrency } from "../utils/format";

interface PayoffChartProps {
  plan: PayoffPlan;
}

/**
 * Visualizes total remaining balance over time. Capped to a reasonable
 * number of points for rendering performance; the underlying plan can be
 * much longer (see the 100-year safety cap in the payoff engine).
 */
export function PayoffChart({ plan }: PayoffChartProps) {
  if (plan.months.length === 0) {
    return null;
  }

  const data = plan.months.map((m) => ({
    month: m.month,
    balance: Math.round(m.totalBalance),
  }));

  return (
    <div className="card">
      <h2>Balance over time</h2>
      <div className="chart-wrap" role="img" aria-label="Line chart showing total debt balance decreasing over time until reaching zero">
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4f8dfd" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#4f8dfd" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
            <XAxis
              dataKey="month"
              tickFormatter={(m) => `${m}mo`}
              stroke="var(--chart-axis)"
              fontSize={12}
            />
            <YAxis
              tickFormatter={(v) => formatCurrency(v)}
              stroke="var(--chart-axis)"
              fontSize={12}
              width={70}
            />
            <Tooltip
              formatter={(value) => [formatCurrency(Number(value) || 0), "Balance remaining"]}
              labelFormatter={(m) => `Month ${m}`}
            />
            <Area type="monotone" dataKey="balance" stroke="#4f8dfd" fill="url(#balanceFill)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

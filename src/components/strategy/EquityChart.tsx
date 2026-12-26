import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { equityCurve, type Trade } from "@/lib/strategy";
import { useI18n } from "@/lib/i18n";

export function EquityChart({ trades, height = 280 }: { trades: Trade[]; height?: number }) {
  const { t } = useI18n();
  const data = equityCurve(trades);
  return (
    <div className="w-full" style={{ height }} dir="ltr" aria-label={t.equityTitle} role="img">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis dataKey="trade" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} stroke="var(--border)" tickLine={false} />
          <YAxis
            domain={["auto", "auto"]}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            stroke="var(--border)"
            tickLine={false}
            tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`}
            width={48}
          />
          <Tooltip
            contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: "var(--radius)" }}
            labelStyle={{ color: "var(--muted-foreground)" }}
            formatter={(value) => [`$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 })}`, t.equityTitle]}
            labelFormatter={(label) => `#${label}`}
          />
          <Line type="monotone" dataKey="equity" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useMemo } from "react";

import { fill, useI18n } from "@/lib/i18n";
import { COINS, recordFor } from "@/lib/record";
import { DEFAULT_RULES } from "@/lib/strategy";

export const Route = createFileRoute("/rules")({
  head: () => ({
    meta: [
      { title: "Rules & Risk — WARROOM" },
      { name: "description", content: "The exact pullback execution model, research methodology and limitations of historical crypto backtests." },
      { property: "og:title", content: "WARROOM Rules & Risk" },
      { property: "og:description", content: "Understand the strategy before trusting a backtest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RulesPage,
});

function Numbered({ items, tone = "default" }: { items: string[]; tone?: "default" | "warning" }) {
  return (
    <div className="mt-5 space-y-4">
      {items.map((item, index) => (
        <div key={item} className="grid grid-cols-[32px_minmax(0,1fr)] gap-3">
          <span className={tone === "warning" ? "flex size-8 items-center justify-center rounded-lg bg-secondary text-warning" : "flex size-8 items-center justify-center rounded-lg bg-secondary text-primary"}>
            {tone === "warning" ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}
          </span>
          <p className="text-sm leading-7 text-foreground">{item}</p>
        </div>
      ))}
    </div>
  );
}

function RulesPage() {
  const { t } = useI18n();
  const total = useMemo(() => COINS.reduce((sum, coin) => sum + recordFor(coin).trades.length, 0), []);
  const steps = [
    fill(t.step1, { trend: DEFAULT_RULES.trendLength }),
    fill(t.step2, { n: DEFAULT_RULES.rsiLength, low: DEFAULT_RULES.rsiLow, high: DEFAULT_RULES.rsiHigh }),
    t.step3,
    fill(t.step4, { k: DEFAULT_RULES.targetAtr, n: DEFAULT_RULES.atrLength }),
    fill(t.step5, { bars: DEFAULT_RULES.maxBars, days: DEFAULT_RULES.maxBars / 6, stop: DEFAULT_RULES.stopAtr }),
    fill(t.step6, { risk: DEFAULT_RULES.riskPct, max: DEFAULT_RULES.maxPositionPct }),
  ];
  const risks = [t.risk1, t.risk2, t.risk3, fill(t.risk4, { fee: DEFAULT_RULES.feePct }), t.risk5];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
      <p className="font-mono text-xs tracking-[0.16em] text-primary">WARROOM / METHODOLOGY</p>
      <h1 className="mt-3 font-display text-5xl font-bold">{t.rulesTitle}</h1>
      <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">{t.rulesSubtitle}</p>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 className="font-display text-3xl font-semibold">{t.howItTrades}</h2>
          <Numbered items={steps} />
        </section>
        <section className="rounded-2xl border border-warning/50 bg-card p-5 sm:p-6">
          <h2 className="font-display text-3xl font-semibold">{t.beforeTrusting}</h2>
          <Numbered items={risks} tone="warning" />
        </section>
      </div>

      <section className="mt-5 rounded-2xl border bg-terminal p-5 sm:p-6">
        <h2 className="font-display text-3xl font-semibold">{t.methodologyTitle}</h2>
        <Numbered items={[t.method1, t.method2, t.method3, t.method4, t.method5]} />
      </section>

      <section className="mt-5 rounded-2xl border bg-card p-5 text-sm leading-7 text-muted-foreground">
        <p>{t.dataThrough}</p>
        <p className="mt-2">{fill(t.tradeCount, { n: total })}</p>
        <p className="mt-4 text-foreground">{t.disclaimerLong}</p>
      </section>
    </div>
  );
}

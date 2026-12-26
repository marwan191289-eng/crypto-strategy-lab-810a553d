import { createFileRoute } from "@tanstack/react-router";
import { Download, FlaskConical, RotateCcw, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { EquityChart } from "@/components/strategy/EquityChart";
import { MetricCard } from "@/components/strategy/MetricCard";
import { StatsGrid } from "@/components/strategy/StatsGrid";
import { StressPanel, WalkForwardPanel } from "@/components/strategy/ResearchPanels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { number, pct, signedPct } from "@/lib/format";
import { downloadTrades } from "@/lib/export";
import { fill, useI18n } from "@/lib/i18n";
import { bundledCandles } from "@/lib/data/candles";
import { COINS, recordFor, type Coin } from "@/lib/record";
import { walkForward, stressTest, type WalkForwardResult } from "@/lib/research";
import { DEFAULT_RULES, optimizeStrategy, type OptimizationResult, type Stats, type StrategyRules } from "@/lib/strategy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lab")({
  head: () => ({
    meta: [
      { title: "Strategy Lab — WARROOM" },
      { name: "description", content: "Tune and test the BTC and ETH pullback strategy with train-only optimization and 2026 validation." },
      { property: "og:title", content: "WARROOM Strategy Lab" },
      { property: "og:description", content: "486 candidates, explicit costs and unseen-data validation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StrategyLab,
});

function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <Input
        id={id}
        type="number"
        className="mt-2 font-mono"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

function PeriodPanel({ title, stats, validation = false }: { title: string; stats: Stats; validation?: boolean }) {
  const { t } = useI18n();
  return (
    <section className={cn("rounded-2xl border bg-card p-5", validation && "border-accent/60")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <span className={cn("rounded-full px-2.5 py-1 text-xs", validation ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground")}>
          {stats.trades} {t.trades.toLowerCase()}
        </span>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4">
        <div><p className="text-xs text-muted-foreground">{t.winRate}</p><p className="mt-1 font-display text-3xl text-success">{pct(stats.winRate, 1)}</p></div>
        <div><p className="text-xs text-muted-foreground">{t.totalReturn}</p><p className="mt-1 font-display text-3xl">{signedPct(stats.totalReturnPct, 1)}</p></div>
        <div><p className="text-xs text-muted-foreground">{t.maxDrawdown}</p><p className="mt-1 font-mono text-warning">{pct(stats.maxDrawdownPct, 1)}</p></div>
        <div><p className="text-xs text-muted-foreground">{t.profitFactor}</p><p className="mt-1 font-mono">{number(stats.profitFactor)}</p></div>
      </div>
    </section>
  );
}

function StrategyLab() {
  const { t } = useI18n();
  const [coin, setCoin] = useState<Coin>("BTC");
  const [rules, setRules] = useState<StrategyRules>({ ...DEFAULT_RULES });
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [walkForwardResult, setWalkForwardResult] = useState<WalkForwardResult | null>(null);
  const [walkForwardRunning, setWalkForwardRunning] = useState(false);
  const record = useMemo(() => recordFor(coin, rules), [coin, rules]);
  const stress = useMemo(() => stressTest(record.trades), [record.trades]);
  const isBaseline = JSON.stringify(rules) === JSON.stringify(DEFAULT_RULES);

  function updateRule(key: keyof StrategyRules, value: number) {
    if (!Number.isFinite(value)) return;
    setRules((current) => ({ ...current, [key]: value }));
    setOptimization(null);
    setWalkForwardResult(null);
  }

  function runOptimizer() {
    setWalkForwardResult(null);
    setOptimizing(true);
    const selectedCoin = coin;
    const base = { ...rules };
    window.setTimeout(() => {
      const result = optimizeStrategy(bundledCandles(selectedCoin), base);
      setRules(result.rules);
      setOptimization(result);
      setOptimizing(false);
    }, 80);
  }

  function runWalkForward() {
    setWalkForwardRunning(true);
    const selectedCoin = coin;
    const base = { ...rules };
    window.setTimeout(() => {
      const result = walkForward(bundledCandles(selectedCoin), base);
      setWalkForwardResult(result);
      setWalkForwardRunning(false);
    }, 80);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="max-w-3xl">
        <p className="font-mono text-xs tracking-[0.16em] text-primary">WARROOM / LAB</p>
        <h1 className="mt-3 font-display text-5xl font-bold">{t.labTitle}</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">{t.labSubtitle}</p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="text-sm font-semibold">{t.chooseCoin}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-secondary p-1">
              {COINS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => { setCoin(item); setOptimization(null); setWalkForwardResult(null); }}
                  aria-pressed={coin === item}
                  className={cn("rounded-md px-4 py-2 font-display text-lg font-semibold text-muted-foreground", coin === item && "bg-primary text-primary-foreground")}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{t.parameters}</h2>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{isBaseline ? t.baseline : t.custom}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <NumberField id="rsi-low" label={t.rsiLow} value={rules.rsiLow} min={1} max={30} step={1} onChange={(value) => updateRule("rsiLow", value)} />
              <NumberField id="rsi-high" label={t.rsiHigh} value={rules.rsiHigh} min={70} max={99} step={1} onChange={(value) => updateRule("rsiHigh", value)} />
              <NumberField id="trend-length" label={t.trendLength} value={rules.trendLength} min={20} max={300} step={10} onChange={(value) => updateRule("trendLength", value)} />
              <NumberField id="target-atr" label={t.targetAtr} value={rules.targetAtr} min={0.1} max={3} step={0.05} onChange={(value) => updateRule("targetAtr", value)} />
              <NumberField id="stop-atr" label={t.stopAtr} value={rules.stopAtr} min={0.5} max={15} step={0.5} onChange={(value) => updateRule("stopAtr", value)} />
              <NumberField id="max-bars" label={t.maxBars} value={rules.maxBars} min={6} max={90} step={6} onChange={(value) => updateRule("maxBars", value)} />
              <NumberField id="fee-pct" label={t.feePct} value={rules.feePct} min={0} max={1} step={0.01} onChange={(value) => updateRule("feePct", value)} />
              <NumberField id="slippage-bps" label={t.slippageBps} value={rules.slippageBps} min={0} max={50} step={1} onChange={(value) => updateRule("slippageBps", value)} />
              <NumberField id="risk-pct" label={t.riskPct} value={rules.riskPct} min={0.1} max={10} step={0.1} onChange={(value) => updateRule("riskPct", value)} />
              <NumberField id="max-position-pct" label={t.maxPositionPct} value={rules.maxPositionPct} min={1} max={100} step={1} onChange={(value) => updateRule("maxPositionPct", value)} />
            </div>
            <Button
              variant="outline"
              className="mt-5 w-full"
              onClick={() => { setRules({ ...DEFAULT_RULES }); setOptimization(null); setWalkForwardResult(null); }}
            >
              <RotateCcw />{t.resetRules}
            </Button>
          </section>
        </aside>

        <div className="min-w-0 space-y-6">
          <section className="terminal-grid rounded-2xl border bg-terminal p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold"><FlaskConical className="size-5 text-primary" />{t.optimizerTitle}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t.optimizerBody}</p>
              </div>
              <Button onClick={runOptimizer} disabled={optimizing} className="shrink-0">
                <Sparkles />{optimizing ? t.optimizing : t.optimize}
              </Button>
            </div>
            {optimization ? (
              <div className="mt-5 rounded-xl border border-primary/50 bg-card p-4">
                <p className="text-sm font-medium text-success">{t.optimizationApplied}</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>{fill(t.candidatesTested, { n: optimization.candidatesTested })}</span>
                  <span>{fill(t.eligibleCandidates, { n: optimization.eligibleCandidates })}</span>
                </div>
              </div>
            ) : null}
          </section>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-3xl font-semibold">{t.currentResults} • {coin}</h2>
              <Button variant="outline" size="sm" onClick={() => downloadTrades(coin, record.trades)} disabled={!record.trades.length}><Download />{t.downloadTrades}</Button>
            </div>
            <div className="mt-4"><StatsGrid stats={record.all} /></div>
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <PeriodPanel title={t.trainingOnly} stats={record.first} />
            <PeriodPanel title={t.validationUntouched} stats={record.later} validation />
          </div>

          <WalkForwardPanel result={walkForwardResult} running={walkForwardRunning} onRun={runWalkForward} />
          <StressPanel result={stress} />

          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-display text-3xl font-semibold">{t.equityTitle}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t.equityCaption}</p>
            {record.trades.length ? <EquityChart trades={record.trades} height={320} /> : <p className="mt-8 text-center text-muted-foreground">{t.noTrades}</p>}
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label={t.rsiLow} value={String(rules.rsiLow)} />
            <MetricCard label={t.targetAtr} value={`${rules.targetAtr}×`} />
            <MetricCard label={t.stopAtr} value={`${rules.stopAtr}×`} tone="warning" />
            <MetricCard label={t.maxBars} value={String(rules.maxBars)} />
          </div>
        </div>
      </div>
    </div>
  );
}

import { Activity, Play, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { day, number, pct, signedPct } from "@/lib/format";
import { fill, useI18n } from "@/lib/i18n";
import type { StressResult, WalkForwardResult } from "@/lib/research";
import { MetricCard } from "./MetricCard";

export function WalkForwardPanel({ result, running, onRun }: { result: WalkForwardResult | null; running: boolean; onRun: () => void }) {
  const { t } = useI18n();
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><Activity className="size-5 text-primary" />{t.walkForwardTitle}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{t.walkForwardBody}</p>
        </div>
        <Button onClick={onRun} disabled={running} className="shrink-0"><Play />{running ? t.runningWalkForward : t.runWalkForward}</Button>
      </div>
      {result ? (
        <div className="mt-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label={t.outOfSampleReturn} value={signedPct(result.stats.totalReturnPct, 1)} tone={result.stats.totalReturnPct >= 0 ? "positive" : "negative"} />
            <MetricCard label={t.maxDrawdown} value={pct(result.stats.maxDrawdownPct, 1)} tone="warning" />
            <MetricCard label={t.profitFactor} value={number(result.stats.profitFactor)} />
            <MetricCard label={t.trades} value={String(result.stats.trades)} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">{fill(t.walkForwardTested, { n: result.candidatesTested })}</p>
          <div className="mt-4 space-y-3">
            {result.folds.map((fold) => (
              <article key={fold.fold} className="rounded-xl border bg-terminal p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">{fill(t.foldTitle, { n: fold.fold })}</h3>
                  <span className="text-xs text-muted-foreground">{day(fold.startTime, t.months)} — {fold.endTime ? day(fold.endTime, t.months) : "…"}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <span>{t.winRate}: <strong className="text-success">{pct(fold.stats.winRate, 1)}</strong></span>
                  <span>{t.totalReturn}: <strong>{signedPct(fold.stats.totalReturnPct, 1)}</strong></span>
                  <span>{t.maxDrawdown}: <strong className="text-warning">{pct(fold.stats.maxDrawdownPct, 1)}</strong></span>
                  <span>{t.trades}: <strong>{fold.stats.trades}</strong></span>
                </div>
                <p className="mt-3 font-mono text-xs text-muted-foreground">RSI {fold.rules.rsiLow}/{fold.rules.rsiHigh} • EMA {fold.rules.trendLength} • {fold.rules.targetAtr}× / {fold.rules.stopAtr}× ATR</p>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function StressPanel({ result }: { result: StressResult }) {
  const { t } = useI18n();
  return (
    <section className="rounded-2xl border bg-terminal p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><ShieldCheck className="size-5 text-primary" />{t.stressTitle}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{fill(t.stressBody, { n: result.simulations })}</p>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label={t.medianReturn} value={signedPct(result.medianReturnPct, 1)} tone={result.medianReturnPct >= 0 ? "positive" : "negative"} />
        <MetricCard label={t.badReturn} value={signedPct(result.p05ReturnPct, 1)} tone={result.p05ReturnPct >= 0 ? "positive" : "negative"} />
        <MetricCard label={t.stressDrawdown} value={pct(result.p95DrawdownPct, 1)} tone="warning" />
        <MetricCard label={t.lossProbability} value={pct(result.lossProbabilityPct, 1)} tone={result.lossProbabilityPct > 50 ? "negative" : "default"} />
      </div>
    </section>
  );
}

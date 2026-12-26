import { number, pct, signedPct } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Stats } from "@/lib/strategy";
import { MetricCard } from "./MetricCard";

export function StatsGrid({ stats, compact = false }: { stats: Stats; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <MetricCard label={t.winRate} value={pct(stats.winRate, 1)} tone="positive" />
      <MetricCard
        label={t.totalReturn}
        value={signedPct(stats.totalReturnPct, 1)}
        tone={stats.totalReturnPct >= 0 ? "positive" : "negative"}
      />
      <MetricCard label={t.maxDrawdown} value={pct(stats.maxDrawdownPct, 1)} tone="warning" />
      <MetricCard label={t.profitFactor} value={number(stats.profitFactor)} />
      <MetricCard label={t.trades} value={String(stats.trades)} />
      {!compact ? <MetricCard label={t.expectancy} value={signedPct(stats.expectancyPct)} /> : null}
      {!compact ? <MetricCard label={t.avgPosition} value={pct(stats.avgPositionSizePct, 1)} /> : null}
      {!compact ? <MetricCard label={t.maxLossStreak} value={String(stats.maxConsecutiveLosses)} tone="warning" /> : null}
    </div>
  );
}

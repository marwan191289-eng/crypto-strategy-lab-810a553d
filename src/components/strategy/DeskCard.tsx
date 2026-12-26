import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { price } from "@/lib/format";
import { fill, useI18n } from "@/lib/i18n";
import type { Desk } from "@/lib/live";
import type { Coin } from "@/lib/record";
import { DEFAULT_RULES } from "@/lib/strategy";
import { cn } from "@/lib/utils";

export function DeskCard({ coin, desk }: { coin: Coin; desk: Desk }) {
  const { t } = useI18n();
  const status = desk.status === "waiting" ? t.standBy : desk.status === "signal" ? (desk.side === "long" ? t.goLong : t.goShort) : desk.side === "long" ? t.inLong : t.inShort;
  const active = desk.status !== "waiting";
  const detail = desk.status === "waiting"
    ? desk.trendUp
      ? fill(t.waitingUp, { low: DEFAULT_RULES.rsiLow, gauge: Math.round(desk.gauge) })
      : fill(t.waitingDown, { high: DEFAULT_RULES.rsiHigh, gauge: Math.round(desk.gauge) })
    : fill(t.tradeLevels, { entry: price(desk.entry ?? 0), target: price(desk.target ?? 0), stop: price(desk.stop ?? 0) });
  const Icon = desk.status === "waiting" ? Minus : desk.side === "long" ? ArrowUpRight : ArrowDownRight;

  return (
    <article className="terminal-grid relative overflow-hidden rounded-2xl border bg-terminal p-5 text-terminal-foreground">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-semibold tracking-wider">{coin}<span className="text-sm text-muted-foreground"> / USDT</span></p>
          <p className="mt-1 text-xs text-muted-foreground">{t.latestPrice}</p>
          <p className="mt-1 font-mono text-xl font-medium tabular-nums">${price(desk.price)}</p>
        </div>
        <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-full border", active ? "border-accent bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground")}>
          <Icon className="size-5" />
        </div>
      </div>
      <div className="mt-6">
        <p className={cn("font-display text-4xl font-bold tracking-wide", active ? "text-warning" : "text-foreground")}>{status}</p>
        <p className="mt-2 min-h-10 text-sm leading-5 text-muted-foreground">{detail}</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-xs">
        <div>
          <p className="text-muted-foreground">{t.rsiGauge}</p>
          <p className="mt-1 font-mono text-base text-foreground">{Number.isFinite(desk.gauge) ? desk.gauge.toFixed(1) : "—"}</p>
        </div>
        <div>
          <p className="text-muted-foreground">{desk.trendUp ? t.trendUp : t.trendDown}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Number.isFinite(desk.gauge) ? Math.max(0, Math.min(100, desk.gauge)) : 0}%` }} />
          </div>
        </div>
      </div>
    </article>
  );
}

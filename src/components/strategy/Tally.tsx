import { fill, useI18n } from "@/lib/i18n";
import type { Trade } from "@/lib/strategy";
import { cn } from "@/lib/utils";

export function Tally({ trades, className }: { trades: Trade[]; className?: string }) {
  const { t } = useI18n();
  const wins = trades.filter((trade) => trade.net > 0).length;
  return (
    <div
      dir="ltr"
      className={cn("flex flex-wrap items-end gap-0.5", className)}
      role="img"
      aria-label={`${wins} / ${trades.length}`}
      title={fill(t.periodCaption, { wins, n: trades.length, net: "" })}
    >
      {trades.map((trade) => (
        <span
          key={trade.entryTime}
          className={cn("w-0.5 rounded-full", trade.net > 0 ? "h-3.5 bg-success" : "h-5 bg-destructive")}
        />
      ))}
    </div>
  );
}

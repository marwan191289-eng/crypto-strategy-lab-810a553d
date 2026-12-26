import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Download, FlaskConical } from "lucide-react";
import { useMemo } from "react";

import { EquityChart } from "@/components/strategy/EquityChart";
import { StatsGrid } from "@/components/strategy/StatsGrid";
import { MetricCard } from "@/components/strategy/MetricCard";
import { Tally } from "@/components/strategy/Tally";
import { Button } from "@/components/ui/button";
import { day, price, signedPct } from "@/lib/format";
import { downloadTrades } from "@/lib/export";
import { fill, useI18n, type Dict } from "@/lib/i18n";
import { isCoin, recordFor } from "@/lib/record";
import { DEFAULT_RULES, type Trade } from "@/lib/strategy";

export const Route = createFileRoute("/coin/$coin")({
  beforeLoad: ({ params }) => {
    if (!isCoin(params.coin)) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      { title: `${params.coin.toUpperCase()} Record — WARROOM` },
      { name: "description", content: "Full simulated trade record, yearly results, compounded equity and drawdown." },
      { property: "og:title", content: `${params.coin.toUpperCase()} Strategy Record` },
      { property: "og:description", content: "Every simulated trade after fees and slippage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CoinRecordPage,
  notFoundComponent: () => <div className="mx-auto max-w-3xl px-4 py-20 text-center">Unknown market.</div>,
});

function reason(trade: Trade, t: Dict): string {
  if (trade.reason === "TARGET") return t.reasonTarget;
  if (trade.reason === "STOP") return t.reasonStop;
  return fill(t.reasonTime, { days: DEFAULT_RULES.maxBars / 6 });
}

function CoinRecordPage() {
  const params = Route.useParams();
  const { t, rtl } = useI18n();
  const coin = isCoin(params.coin) ? params.coin : "BTC";
  const record = useMemo(() => recordFor(coin), [coin]);
  const newest = useMemo(() => [...record.trades].reverse(), [record.trades]);
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs tracking-[0.16em] text-primary">WARROOM / {coin}</p>
          <h1 className="mt-3 font-display text-5xl font-bold">{fill(t.coinTitle, { coin })}</h1>
          <p className="mt-3 text-muted-foreground">{fill(t.tradeCount, { n: record.trades.length })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadTrades(coin, record.trades)} disabled={!record.trades.length}><Download />{t.downloadTrades}</Button>
          <Button asChild>
            <Link to="/lab"><FlaskConical />{t.openLab}<Arrow /></Link>
          </Button>
        </div>
      </div>

      <div className="mt-8"><StatsGrid stats={record.all} /></div>
      <p className="mt-5 max-w-3xl text-sm leading-6 text-muted-foreground">
        {fill(t.coinSummary, { avg: signedPct(record.typicalWinPct), worst: signedPct(record.all.worstPct), drawdown: signedPct(-record.all.maxDrawdownPct, 1) })}
      </p>
      <div className="mt-5 max-w-sm"><MetricCard label={t.buyAndHold} value={signedPct(record.benchmarkPct, 1)} tone={record.benchmarkPct >= 0 ? "positive" : "negative"} /></div>

      <section className="mt-8 rounded-2xl border bg-card p-5">
        <h2 className="font-display text-3xl font-semibold">{t.equityTitle}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t.equityCaption}</p>
        <EquityChart trades={record.trades} height={320} />
      </section>

      <section className="mt-8">
        <h2 className="font-display text-3xl font-semibold">{t.yearByYear}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {[...record.years].reverse().map((year) => (
            <article key={year.year} className="rounded-xl border bg-card p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-3xl font-semibold">{year.year}</h3>
                <p className="font-display text-2xl text-success">{year.stats.winRate.toFixed(0)}%</p>
              </div>
              <Tally trades={year.trades} className="mt-4" />
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {fill(t.periodCaption, { wins: year.stats.wins, n: year.stats.trades, net: signedPct(year.stats.netPct, 1) })}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-3xl font-semibold">{t.tradesNewest}</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-secondary text-start text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t.entry}</th>
                <th className="px-4 py-3 text-start font-medium">{t.side}</th>
                <th className="px-4 py-3 text-start font-medium">{t.exit}</th>
                <th className="px-4 py-3 text-start font-medium">{t.result}</th>
              </tr>
            </thead>
            <tbody>
              {newest.map((trade) => (
                <tr key={trade.entryTime} className="border-b last:border-0">
                  <td className="px-4 py-4">
                    <p className="font-medium">{fill(trade.side === "long" ? t.longFrom : t.shortFrom, { price: price(trade.entry) })}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{day(trade.entryTime, t.months)}</p>
                  </td>
                  <td className="px-4 py-4">{trade.side === "long" ? t.long : t.short}</td>
                  <td className="px-4 py-4">
                    <p className="font-mono">${price(trade.exit)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{day(trade.exitTime, t.months)}{t.comma} {reason(trade, t)}</p>
                  </td>
                  <td className={trade.net > 0 ? "px-4 py-4 font-mono font-semibold text-success" : "px-4 py-4 font-mono font-semibold text-destructive"}>
                    {signedPct(100 * trade.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

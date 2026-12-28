import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ClientOnly, createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, FlaskConical, RefreshCw, ShieldCheck, TestTube2, TrendingDown } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { DeskCard } from "@/components/strategy/DeskCard";
import { EquityChart } from "@/components/strategy/EquityChart";
import { StatsGrid } from "@/components/strategy/StatsGrid";
import { Tally } from "@/components/strategy/Tally";
import { clock, signedPct } from "@/lib/format";
import { fill, useI18n } from "@/lib/i18n";
import { liveDesksQueryOptions } from "@/lib/live";
import { COINS, recordFor } from "@/lib/record";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(liveDesksQueryOptions()),
  head: () => ({
    meta: [
      { title: "WARROOM — BTC & ETH Strategy Research" },
      { name: "description", content: "Live four-hour signals and a 2022–2026 strategy record with costs, drawdown and unseen-data validation." },
      { property: "og:title", content: "WARROOM — Crypto Strategy Research" },
      { property: "og:description", content: "Test the pullback rule, not a profit promise." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: IndexNotFound,
});

function IndexError({ error }: ErrorComponentProps) {
  return <div className="mx-auto max-w-3xl px-4 py-20 text-center"><h1 className="text-2xl font-semibold">The research desk could not load</h1><p className="mt-3 text-muted-foreground">{error instanceof Error ? error.message : "Unknown loading error"}</p></div>;
}

function IndexNotFound() {
  return <div className="mx-auto max-w-3xl px-4 py-20 text-center">Page not found.</div>;
}

function Index() {
  const { t, rtl } = useI18n();
  const queryClient = useQueryClient();
  const liveQuery = useSuspenseQuery(liveDesksQueryOptions());
  const records = useMemo(() => COINS.map((coin) => ({ coin, record: recordFor(coin) })), []);
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  const live = liveQuery.data;

  return (
    <>
      <section className="terminal-grid relative overflow-hidden border-b bg-terminal">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:py-20">
          <div>
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-primary">{t.heroEyebrow}</p>
            <h1 className="mt-5 max-w-4xl font-display text-5xl font-bold leading-[0.95] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
              {t.heroTitle}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">{t.heroBody}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="glow-primary">
                <Link to="/lab"><FlaskConical />{t.heroPrimary}<Arrow /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/rules">{t.heroSecondary}</Link>
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border bg-card/70 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary"><ShieldCheck className="size-5" /></span>
              <div>
                <p className="font-semibold">{t.researchUpgrades}</p>
                <p className="text-xs text-muted-foreground">{t.dataThrough}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 border-t pt-5">
              <div><p className="font-display text-3xl font-semibold text-success">2022–25</p><p className="mt-1 text-xs text-muted-foreground">{t.trainingOnly}</p></div>
              <div><p className="font-display text-3xl font-semibold text-warning">2026</p><p className="mt-1 text-xs text-muted-foreground">{t.validationUntouched}</p></div>
              <div><p className="font-display text-3xl font-semibold">486</p><p className="mt-1 text-xs text-muted-foreground">{t.optimizerTitle}</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold">{t.liveDesk}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t.liveDeskCaption}</p>
          </div>
          <div className="flex items-center gap-3">
            {live.updatedAt ? <ClientOnly fallback={<span className="text-xs text-muted-foreground">{fill(t.updatedAt, { time: "—" })}</span>}><span className="text-xs text-muted-foreground">{fill(t.updatedAt, { time: clock(new Date(live.updatedAt)) })}</span></ClientOnly> : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ["live-desks"] })}
              disabled={liveQuery.isRefetching}
            >
              <RefreshCw className={liveQuery.isRefetching ? "animate-spin" : undefined} />
              {liveQuery.isRefetching ? t.refreshing : t.refresh}
            </Button>
          </div>
        </div>
        {live.failed || !live.desks ? (
          <div className="mt-6 rounded-xl border border-warning bg-card p-5 text-warning">{t.liveError}</div>
        ) : (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {COINS.map((coin) => {
              const desk = live.desks?.[coin];
              return desk ? <DeskCard key={coin} coin={coin} desk={desk} /> : null;
            })}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="max-w-3xl">
          <h2 className="font-display text-4xl font-semibold">{t.record}</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{t.recordIntro}</p>
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {records.map(({ coin, record }) => (
            <article key={coin} className="rounded-2xl border bg-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-display text-3xl font-semibold">{coin === "BTC" ? t.bitcoin : t.ethereum}</p>
                  <p className="mt-1 font-mono text-sm text-muted-foreground">{fill(t.tradeCount, { n: record.trades.length })}</p>
                </div>
                <div className="text-end">
                  <p className="text-xs text-muted-foreground">{t.periodLater}</p>
                  <p className="mt-1 font-display text-3xl font-semibold text-success">{record.later.winRate.toFixed(1)}%</p>
                </div>
              </div>
              <Tally trades={record.trades} className="mt-5" />
              <div className="mt-5"><StatsGrid stats={record.all} compact /></div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button asChild variant="secondary">
                  <Link to="/coin/$coin" params={{ coin }}>{t.viewRecord}<Arrow /></Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link to="/lab">{t.openLab}</Link>
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y bg-terminal">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 className="font-display text-4xl font-semibold">{t.equityTitle}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{t.equityCaption}</p>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {records.map(({ coin, record }) => (
              <div key={coin} className="rounded-2xl border bg-card p-4">
                <div className="flex items-center justify-between px-2">
                  <p className="font-display text-2xl font-semibold">{coin}</p>
                  <p className="font-mono text-sm text-success">{signedPct(record.all.totalReturnPct, 1)}</p>
                </div>
                <EquityChart trades={record.trades} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="font-display text-4xl font-semibold">{t.researchUpgrades}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            { icon: TestTube2, title: t.upgradeTrainTitle, body: t.upgradeTrainBody },
            { icon: ShieldCheck, title: t.upgradeCostsTitle, body: t.upgradeCostsBody },
            { icon: TrendingDown, title: t.upgradeRiskTitle, body: t.upgradeRiskBody },
          ].map((item) => (
            <article key={item.title} className="rounded-2xl border bg-card p-5">
              <item.icon className="size-6 text-primary" />
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

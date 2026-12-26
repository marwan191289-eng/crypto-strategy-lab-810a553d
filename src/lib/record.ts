import { bundledCandles } from "./data/candles";
import { byPeriod, byYear, run, stats, type Stats, type StrategyRules, type Trade, DEFAULT_RULES } from "./strategy";

export const COINS = ["BTC", "ETH"] as const;
export type Coin = (typeof COINS)[number];

export interface CoinRecord {
  trades: Trade[];
  all: Stats;
  first: Stats;
  later: Stats;
  years: { year: number; trades: Trade[]; stats: Stats }[];
  typicalWinPct: number;
  benchmarkPct: number;
}

export function recordFor(coin: Coin, rules: StrategyRules = DEFAULT_RULES): CoinRecord {
  const candles = bundledCandles(coin);
  const trades = run(candles, rules).trades;
  const first = candles[0];
  const last = candles[candles.length - 1];
  let benchmarkPct = 0;
  if (first && last) {
    const slip = rules.slippageBps / 10000;
    const entry = first[1] * (1 + slip);
    const exit = last[4] * (1 - slip);
    benchmarkPct = 100 * ((exit - entry) / entry - (2 * rules.feePct) / 100);
  }
  const periods = byPeriod(trades);
  const all = stats(trades);
  const gains = trades.reduce((sum, trade) => (trade.net > 0 ? sum + trade.net : sum), 0);
  return {
    trades,
    all,
    first: stats(periods.first),
    later: stats(periods.later),
    years: byYear(trades).map((year) => ({ ...year, stats: stats(year.trades) })),
    typicalWinPct: all.wins ? (100 * gains) / all.wins : 0,
    benchmarkPct,
  };
}

export function isCoin(value: unknown): value is Coin {
  return value === "BTC" || value === "ETH";
}

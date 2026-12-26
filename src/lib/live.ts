import { queryOptions } from "@tanstack/react-query";

import { COINS, type Coin } from "./record";
import { DEFAULT_RULES, run, type Candle, type Side } from "./strategy";

export interface Desk {
  status: "waiting" | "signal" | "open";
  side?: Side;
  entry?: number;
  target?: number;
  stop?: number;
  price: number;
  gauge: number;
  trendUp: boolean;
}

export interface LiveDeskData {
  desks: Record<Coin, Desk> | null;
  failed: boolean;
  updatedAt: number | null;
}

type Kline = [openTime: number, open: string, high: string, low: string, close: string, volume: string, closeTime: number];

async function loadDesk(coin: Coin): Promise<Desk> {
  const response = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${coin}USDT&interval=4h&limit=1000`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("prices unavailable");
  const rows = (await response.json()) as Kline[];
  const now = Date.now();
  const closed = rows.filter((row) => row[6] < now);
  const current = rows.find((row) => row[6] >= now);
  if (closed.length < DEFAULT_RULES.trendLength + 1) throw new Error("not enough history");
  const candles = closed.map((row): Candle => [row[0] / 1000, Number(row[1]), Number(row[2]), Number(row[3]), Number(row[4])]);
  const result = run(candles);
  const base = { price: current ? Number(current[4]) : result.close, gauge: result.rsi, trendUp: result.trendUp };
  if (result.open) {
    const { side, entry, target, stop } = result.open;
    return { ...base, status: "open", side, entry, target, stop };
  }
  if (result.signal) {
    const direction = result.signal.side === "long" ? 1 : -1;
    const entry = (current ? Number(current[1]) : result.close) * (1 + (direction * DEFAULT_RULES.slippageBps) / 10000);
    return {
      ...base,
      status: "signal",
      side: result.signal.side,
      entry,
      target: entry + direction * DEFAULT_RULES.targetAtr * result.signal.atr,
      stop: entry - direction * DEFAULT_RULES.stopAtr * result.signal.atr,
    };
  }
  return { ...base, status: "waiting" };
}

async function loadLiveDesks(): Promise<LiveDeskData> {
  try {
    const loaded = await Promise.all(COINS.map(loadDesk));
    const btc = loaded[0];
    const eth = loaded[1];
    if (!btc || !eth) throw new Error("incomplete market data");
    return { desks: { BTC: btc, ETH: eth }, failed: false, updatedAt: Date.now() };
  } catch {
    return { desks: null, failed: true, updatedAt: null };
  }
}

export function liveDesksQueryOptions() {
  return queryOptions({
    queryKey: ["live-desks"],
    queryFn: loadLiveDesks,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
}

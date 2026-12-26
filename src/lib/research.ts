import { DEFAULT_RULES, run, selectParameters, stats, type Candle, type Stats, type StrategyRules, type Trade } from "./strategy";

export interface WalkForwardFold {
  fold: number;
  startTime: number;
  endTime: number | null;
  rules: StrategyRules;
  stats: Stats;
  candidatesTested: number;
  eligibleCandidates: number;
}

export interface WalkForwardResult {
  folds: WalkForwardFold[];
  trades: Trade[];
  stats: Stats;
  candidatesTested: number;
}

/**
 * Anchored walk-forward research: each fold chooses rules on the past only,
 * then measures the next unseen block. No fold can rank its own test trades.
 */
export function walkForward(candles: Candle[], base: StrategyRules = DEFAULT_RULES, foldCount = 3): WalkForwardResult {
  const count = Math.max(1, Math.min(5, Math.floor(foldCount)));
  const blockSize = Math.floor(candles.length / (count + 1));
  const folds: WalkForwardFold[] = [];
  const trades: Trade[] = [];
  let candidatesTested = 0;
  if (blockSize < 2) return { folds, trades, stats: stats(trades), candidatesTested };

  for (let fold = 0; fold < count; fold++) {
    const trainEnd = blockSize * (fold + 1);
    const testStart = trainEnd;
    const testEnd = fold === count - 1 ? candles.length : Math.min(candles.length, blockSize * (fold + 2));
    const startCandle = candles[testStart];
    if (!startCandle || testEnd <= testStart) continue;
    const selection = selectParameters(candles.slice(0, trainEnd), base);
    const endTime = candles[testEnd]?.[0] ?? null;
    const testTrades = run(candles.slice(0, testEnd), selection.rules).trades.filter(
      (trade) => trade.entryTime >= startCandle[0] && (endTime === null || trade.entryTime < endTime),
    );
    folds.push({
      fold: fold + 1,
      startTime: startCandle[0],
      endTime,
      rules: selection.rules,
      stats: stats(testTrades),
      candidatesTested: selection.candidatesTested,
      eligibleCandidates: selection.eligibleCandidates,
    });
    trades.push(...testTrades);
    candidatesTested += selection.candidatesTested;
  }
  return { folds, trades, stats: stats(trades), candidatesTested };
}

export interface StressResult {
  simulations: number;
  medianReturnPct: number;
  p05ReturnPct: number;
  p95DrawdownPct: number;
  lossProbabilityPct: number;
}

function percentile(sorted: number[], fraction: number): number {
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * fraction)));
  return sorted[index] ?? 0;
}

/** Deterministic bootstrap of the observed trade distribution, not a forecast. */
export function stressTest(trades: Trade[], simulations = 400, seed = 42): StressResult {
  const count = Math.max(100, Math.min(2000, Math.floor(simulations)));
  if (!trades.length) return { simulations: 0, medianReturnPct: 0, p05ReturnPct: 0, p95DrawdownPct: 0, lossProbabilityPct: 0 };
  let state = seed >>> 0;
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const returns: number[] = [];
  const drawdowns: number[] = [];
  let losses = 0;
  for (let simulation = 0; simulation < count; simulation++) {
    let equity = 1;
    let peak = 1;
    let maxDrawdown = 0;
    for (let index = 0; index < trades.length; index++) {
      const trade = trades[Math.floor(random() * trades.length)];
      if (!trade) continue;
      equity *= Math.max(0, 1 + trade.net);
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak > 0 ? (peak - equity) / peak : 0);
    }
    const totalReturn = 100 * (equity - 1);
    returns.push(totalReturn);
    drawdowns.push(100 * maxDrawdown);
    if (totalReturn < 0) losses++;
  }
  returns.sort((a, b) => a - b);
  drawdowns.sort((a, b) => a - b);
  return {
    simulations: count,
    medianReturnPct: percentile(returns, 0.5),
    p05ReturnPct: percentile(returns, 0.05),
    p95DrawdownPct: percentile(drawdowns, 0.95),
    lossProbabilityPct: (100 * losses) / count,
  };
}

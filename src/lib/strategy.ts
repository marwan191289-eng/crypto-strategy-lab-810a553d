// Pure four-hour pullback research engine: indicators, execution simulation,
// configurable costs, portfolio statistics and train-only parameter search.

export type Candle = [time: number, open: number, high: number, low: number, close: number];
export type Side = "long" | "short";
export type ExitReason = "TARGET" | "STOP" | "TIME";

export interface StrategyRules {
  rsiLength: number;
  rsiLow: number;
  rsiHigh: number;
  trendLength: number;
  atrLength: number;
  targetAtr: number;
  stopAtr: number;
  maxBars: number;
  /** Fee per side, in percent of the position. */
  feePct: number;
  /** Slippage per market fill, in basis points. */
  slippageBps: number;
  /** Equity percentage risked when the initial stop is hit. */
  riskPct: number;
  /** Maximum notional position as a percentage of equity; capped at 100. */
  maxPositionPct: number;
}

export const DEFAULT_RULES: StrategyRules = {
  rsiLength: 2,
  rsiLow: 5,
  rsiHigh: 95,
  trendLength: 100,
  atrLength: 14,
  targetAtr: 0.35,
  stopAtr: 10,
  maxBars: 36,
  feePct: 0.05,
  slippageBps: 2,
  riskPct: 1,
  maxPositionPct: 100,
};

/** Backwards-compatible name used by the migrated source screens. */
export const RULES = DEFAULT_RULES;
export const MIN_TRADES = 30;
export const MIN_PROFIT_FACTOR = 1.05;
export const LATER_PERIOD_START = Date.UTC(2026, 0, 1) / 1000;

export interface Trade {
  entryTime: number;
  exitTime: number;
  side: Side;
  entry: number;
  exit: number;
  reason: ExitReason;
  /** Net return on simulated equity after sizing, fees and slippage, as a fraction. */
  net: number;
  /** Net return of the underlying position before equity sizing, as a fraction. */
  positionNet: number;
  /** Notional position size as a percentage of simulated equity. */
  positionSizePct: number;
}

export interface OpenTrade {
  side: Side;
  entryTime: number;
  entry: number;
  target: number;
  stop: number;
}

export interface Signal {
  side: Side;
  atr: number;
}

export interface Run {
  trades: Trade[];
  open: OpenTrade | null;
  signal: Signal | null;
  rsi: number;
  trendUp: boolean;
  close: number;
}

export interface Stats {
  trades: number;
  wins: number;
  winRate: number;
  profitFactor: number;
  /** Sum of equity returns after risk-based position sizing. */
  netPct: number;
  /** Drawdown of the summed equity-return series. */
  drawdownPct: number;
  worstPct: number;
  /** Compounded return after risk-based position sizing. */
  totalReturnPct: number;
  /** Peak-to-trough drawdown of compounded equity. */
  maxDrawdownPct: number;
  expectancyPct: number;
  avgWinPct: number;
  avgLossPct: number;
  avgPositionSizePct: number;
  maxConsecutiveLosses: number;
  longTrades: number;
  shortTrades: number;
}

export interface EquityPoint {
  trade: number;
  time: number;
  equity: number;
  drawdownPct: number;
}

export interface OptimizationResult {
  rules: StrategyRules;
  training: Stats;
  validation: Stats;
  candidatesTested: number;
  eligibleCandidates: number;
}

function finite(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value);
}

/** Exponential average seeded on the first finite value. */
function ewm(values: number[], alpha: number, minPeriods: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  let prev = NaN;
  let seen = 0;
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (!finite(value)) continue;
    prev = Number.isFinite(prev) ? prev + alpha * (value - prev) : value;
    seen++;
    if (seen >= minPeriods) out[i] = prev;
  }
  return out;
}

export function indicators(candles: Candle[], rules: StrategyRules = DEFAULT_RULES) {
  const close = candles.map((candle) => candle[4]);
  const up: number[] = [NaN];
  const down: number[] = [NaN];
  const range: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    const candle = candles[i]!;
    const [, , high, low] = candle;
    if (i === 0) {
      range.push(high - low);
      continue;
    }
    const previousClose = candles[i - 1]![4];
    const change = close[i]! - previousClose;
    up.push(Math.max(change, 0));
    down.push(Math.max(-change, 0));
    range.push(Math.max(high - low, Math.abs(high - previousClose), Math.abs(low - previousClose)));
  }
  const avgUp = ewm(up, 1 / rules.rsiLength, rules.rsiLength);
  const avgDown = ewm(down, 1 / rules.rsiLength, rules.rsiLength);
  const rsi = avgUp.map((value, i) => {
    const downValue = avgDown[i];
    return finite(downValue) && value + downValue > 0 ? (100 * value) / (value + downValue) : NaN;
  });
  const atr = ewm(range, 1 / rules.atrLength, rules.atrLength);
  const trend = ewm(close, 2 / (rules.trendLength + 1), rules.trendLength);
  return { rsi, atr, trend };
}

/** A signal on one candle is entered at the next candle's open; no look-ahead. */
export function run(candles: Candle[], rules: StrategyRules = DEFAULT_RULES): Run {
  if (candles.length === 0) {
    return { trades: [], open: null, signal: null, rsi: NaN, trendUp: false, close: NaN };
  }
  const { rsi, atr, trend } = indicators(candles, rules);
  const n = candles.length;
  const slip = rules.slippageBps / 10000;
  const fee = rules.feePct / 100;
  const signalAt = (i: number): Side | null => {
    const trendAt = trend[i];
    const rsiAt = rsi[i];
    const atrAt = atr[i];
    if (!finite(trendAt) || !finite(rsiAt) || !finite(atrAt)) return null;
    const candle = candles[i];
    if (!candle) return null;
    const close = candle[4];
    if (rsiAt < rules.rsiLow && close > trendAt) return "long";
    if (rsiAt > rules.rsiHigh && close < trendAt) return "short";
    return null;
  };

  const trades: Trade[] = [];
  let open: OpenTrade | null = null;
  let i = 0;
  while (i < n - 1) {
    const side = signalAt(i);
    if (!side) {
      i++;
      continue;
    }
    const atrAt = atr[i];
    const firstCandle = candles[i + 1];
    if (!finite(atrAt) || !firstCandle) break;
    const dir = side === "long" ? 1 : -1;
    const first = i + 1;
    const entry = firstCandle[1] * (1 + dir * slip);
    const target = entry + dir * rules.targetAtr * atrAt;
    const stop = entry - dir * rules.stopAtr * atrAt;
    let exit: number | null = null;
    let reason: ExitReason = "TIME";
    let k = first;
    for (; k < n; k++) {
      const candle = candles[k];
      if (!candle) break;
      const [, openPrice, high, low, close] = candle;
      // Conservative when one candle touches both levels: the stop wins.
      if (dir === 1 ? low <= stop : high >= stop) {
        exit = (dir === 1 ? Math.min(openPrice, stop) : Math.max(openPrice, stop)) * (1 - dir * slip);
        reason = "STOP";
        break;
      }
      if (dir === 1 ? high >= target : low <= target) {
        exit = target;
        reason = "TARGET";
        break;
      }
      if (k - first + 1 >= rules.maxBars) {
        exit = close * (1 - dir * slip);
        reason = "TIME";
        break;
      }
    }
    if (exit === null) {
      open = { side, entryTime: firstCandle[0], entry, target, stop };
      i = n;
      break;
    }
    const exitCandle = candles[k];
    if (!exitCandle) break;
    const positionNet = (dir * (exit - entry)) / entry - 2 * fee;
    const stopDistance = Math.abs(entry - stop) / entry;
    const riskFraction = Math.max(0, rules.riskPct) / 100;
    const maxPositionFraction = Math.min(1, Math.max(0, rules.maxPositionPct) / 100);
    const positionFraction = stopDistance > 0 ? Math.min(maxPositionFraction, riskFraction / stopDistance) : 0;
    trades.push({
      entryTime: firstCandle[0],
      exitTime: exitCandle[0],
      side,
      entry,
      exit,
      reason,
      net: positionNet * positionFraction,
      positionNet,
      positionSizePct: positionFraction * 100,
    });
    i = k + 1;
  }

  const last = n - 1;
  const lastSide = !open && i === last ? signalAt(last) : null;
  const lastAtr = atr[last];
  const lastCandle = candles[last]!;
  const lastTrend = trend[last];
  return {
    trades,
    open,
    signal: lastSide && finite(lastAtr) ? { side: lastSide, atr: lastAtr } : null,
    rsi: rsi[last] ?? NaN,
    trendUp: finite(lastTrend) ? lastCandle[4] > lastTrend : false,
    close: lastCandle[4],
  };
}

export function stats(trades: Trade[]): Stats {
  let wins = 0;
  let losses = 0;
  let gain = 0;
  let loss = 0;
  let sum = 0;
  let peak = 0;
  let drawdown = 0;
  let worst = 0;
  let equity = 1;
  let equityPeak = 1;
  let maxDrawdown = 0;
  let positionSizeTotal = 0;
  let consecutiveLosses = 0;
  let maxConsecutiveLosses = 0;
  let longTrades = 0;
  let shortTrades = 0;
  for (const trade of trades) {
    positionSizeTotal += trade.positionSizePct;
    if (trade.side === "long") longTrades++;
    else shortTrades++;
    if (trade.net > 0) {
      wins++;
      gain += trade.net;
      consecutiveLosses = 0;
    } else {
      losses++;
      loss -= trade.net;
      consecutiveLosses++;
      maxConsecutiveLosses = Math.max(maxConsecutiveLosses, consecutiveLosses);
    }
    sum += trade.net;
    peak = Math.max(peak, sum);
    drawdown = Math.max(drawdown, peak - sum);
    worst = Math.min(worst, trade.net);
    equity *= Math.max(0, 1 + trade.net);
    equityPeak = Math.max(equityPeak, equity);
    maxDrawdown = Math.max(maxDrawdown, equityPeak > 0 ? (equityPeak - equity) / equityPeak : 0);
  }
  return {
    trades: trades.length,
    wins,
    winRate: trades.length ? (100 * wins) / trades.length : 0,
    profitFactor: loss > 0 ? gain / loss : gain > 0 ? Infinity : 0,
    netPct: 100 * sum,
    drawdownPct: 100 * drawdown,
    worstPct: 100 * worst,
    totalReturnPct: 100 * (equity - 1),
    maxDrawdownPct: 100 * maxDrawdown,
    expectancyPct: trades.length ? (100 * sum) / trades.length : 0,
    avgWinPct: wins ? (100 * gain) / wins : 0,
    avgLossPct: losses ? (-100 * loss) / losses : 0,
    avgPositionSizePct: trades.length ? positionSizeTotal / trades.length : 0,
    maxConsecutiveLosses,
    longTrades,
    shortTrades,
  };
}

export function equityCurve(trades: Trade[], initialEquity = 10000): EquityPoint[] {
  const first = trades[0];
  const points: EquityPoint[] = [{ trade: 0, time: first?.entryTime ?? 0, equity: initialEquity, drawdownPct: 0 }];
  let equity = initialEquity;
  let peak = initialEquity;
  trades.forEach((trade, index) => {
    equity *= Math.max(0, 1 + trade.net);
    peak = Math.max(peak, equity);
    points.push({
      trade: index + 1,
      time: trade.exitTime,
      equity,
      drawdownPct: peak > 0 ? (100 * (peak - equity)) / peak : 0,
    });
  });
  return points;
}

export function byPeriod(trades: Trade[]): { first: Trade[]; later: Trade[] } {
  return {
    first: trades.filter((trade) => trade.entryTime < LATER_PERIOD_START),
    later: trades.filter((trade) => trade.entryTime >= LATER_PERIOD_START),
  };
}

export function byYear(trades: Trade[]): { year: number; trades: Trade[] }[] {
  const years = new Map<number, Trade[]>();
  for (const trade of trades) {
    const year = new Date(trade.entryTime * 1000).getUTCFullYear();
    const list = years.get(year);
    if (list) list.push(trade);
    else years.set(year, [trade]);
  }
  return [...years.entries()].sort((a, b) => a[0] - b[0]).map(([year, list]) => ({ year, trades: list }));
}

function candidateGrid(base: StrategyRules): StrategyRules[] {
  const candidates: StrategyRules[] = [];
  for (const rsiLow of [3, 5, 8]) {
    for (const rsiHigh of [92, 95, 98]) {
      for (const trendLength of [50, 100, 200]) {
        for (const targetAtr of [0.25, 0.35, 0.5]) {
          for (const stopAtr of [3, 6, 10]) {
            for (const maxBars of [24, 36]) {
              candidates.push({ ...base, rsiLow, rsiHigh, trendLength, targetAtr, stopAtr, maxBars });
            }
          }
        }
      }
    }
  }
  return candidates;
}

/** Rewards net progress but penalizes drawdown, tail losses and extreme profit factors. */
function robustnessScore(value: Stats): number {
  const profitFactor = Number.isFinite(value.profitFactor) ? Math.min(value.profitFactor, 6) : 6;
  return value.netPct - 1.25 * value.drawdownPct + 3 * profitFactor - 0.15 * Math.abs(value.worstPct);
}

export interface ParameterSelection {
  rules: StrategyRules;
  training: Stats;
  candidatesTested: number;
  eligibleCandidates: number;
}

/**
 * Select parameters on one historical window. The caller decides which later
 * window is held out; this function never receives or ranks validation trades.
 */
export function selectParameters(candles: Candle[], base: StrategyRules = DEFAULT_RULES): ParameterSelection {
  const candidates = candidateGrid(base);
  let bestRules = base;
  let bestTraining = stats([]);
  let bestScore = -Infinity;
  let eligibleCandidates = 0;
  for (const candidate of candidates) {
    const result = stats(run(candles, candidate).trades);
    if (result.trades < MIN_TRADES || result.netPct <= 0 || result.profitFactor < MIN_PROFIT_FACTOR) continue;
    eligibleCandidates++;
    const score = robustnessScore(result);
    if (score > bestScore) {
      bestScore = score;
      bestRules = candidate;
      bestTraining = result;
    }
  }
  return {
    rules: bestRules,
    training: bestTraining,
    candidatesTested: candidates.length,
    eligibleCandidates,
  };
}

/** Select on 2022–2025, then evaluate 2026 without using it for selection. */
export function optimizeStrategy(candles: Candle[], base: StrategyRules = DEFAULT_RULES): OptimizationResult {
  const trainingCandles = candles.filter((candle) => candle[0] < LATER_PERIOD_START);
  const selection = selectParameters(trainingCandles, base);
  const periods = byPeriod(run(candles, selection.rules).trades);
  return {
    rules: selection.rules,
    training: stats(periods.first),
    validation: stats(periods.later),
    candidatesTested: selection.candidatesTested,
    eligibleCandidates: selection.eligibleCandidates,
  };
}

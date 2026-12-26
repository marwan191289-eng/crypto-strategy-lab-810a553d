import { describe, expect, it } from "vitest";

import { stressTest } from "@/lib/research";
import { DEFAULT_RULES, run, stats, type Candle, type Trade } from "@/lib/strategy";

const signalCandles: Candle[] = [
  [0, 100, 101, 99, 100],
  [1, 100, 111, 99, 110],
  [2, 110, 121, 109, 120],
  [3, 120, 120, 118, 119],
  [4, 120, 122, 119, 121],
];

const rules = {
  ...DEFAULT_RULES,
  rsiLength: 1,
  rsiLow: 5,
  rsiHigh: 95,
  trendLength: 3,
  atrLength: 1,
  targetAtr: 0.5,
  stopAtr: 2,
  maxBars: 5,
  feePct: 0,
  slippageBps: 0,
  riskPct: 1,
  maxPositionPct: 100,
};

function trade(net: number): Trade {
  return {
    entryTime: 1,
    exitTime: 2,
    side: "long",
    entry: 100,
    exit: 100 + net,
    reason: "TIME",
    net,
    positionNet: net,
    positionSizePct: 100,
  };
}

describe("risk-aware strategy research", () => {
  it("enters at the next open and sizes the position from stop risk", () => {
    const result = run(signalCandles, rules);
    expect(result.trades).toHaveLength(1);
    const executed = result.trades[0]!;
    expect(executed.entry).toBe(120);
    expect(executed.reason).toBe("TARGET");
    expect(executed.positionSizePct).toBeCloseTo(30, 6);
    expect(executed.net).toBeCloseTo(executed.positionNet * 0.3, 10);
  });

  it("counts the stop first when one candle touches both levels", () => {
    const candles = signalCandles.map((candle, index): Candle => index === 4 ? [4, 120, 122, 115, 116] : candle);
    const result = run(candles, rules);
    expect(result.trades[0]?.reason).toBe("STOP");
    expect(result.trades[0]?.net).toBeLessThan(0);
  });

  it("caps notional exposure independently of the requested risk", () => {
    const result = run(signalCandles, { ...rules, riskPct: 50, maxPositionPct: 25 });
    expect(result.trades[0]?.positionSizePct).toBe(25);
  });

  it("tracks losing streaks and produces repeatable stress results", () => {
    const measured = stats([trade(0.01), trade(-0.01), trade(-0.02), trade(0.03)]);
    expect(measured.maxConsecutiveLosses).toBe(2);
    expect(measured.longTrades).toBe(4);
    expect(stressTest([trade(0.01), trade(-0.01)], 100, 7)).toEqual(stressTest([trade(0.01), trade(-0.01)], 100, 7));
  });
});

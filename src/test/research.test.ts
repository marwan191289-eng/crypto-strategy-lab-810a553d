import { describe, expect, it } from "vitest";

import { bundledCandles } from "@/lib/data/candles";
import { tradesToCsv } from "@/lib/export";
import { recordFor } from "@/lib/record";
import { stressTest, walkForward } from "@/lib/research";
import { DEFAULT_RULES, selectParameters, type Candle, type Trade } from "@/lib/strategy";

function trade(net: number): Trade {
  return { entryTime: 1, exitTime: 2, side: "long", entry: 100, exit: 101, reason: "TIME", net, positionNet: net, positionSizePct: 100 };
}

describe("research verification", () => {
  it.each(["BTC", "ETH"] as const)("preserves complete four-hour %s candles and valid simulation results", (coin) => {
    const candles = bundledCandles(coin);
    expect(candles).toHaveLength(10770);
    expect(candles[0]?.[0]).toBe(Date.UTC(2022, 0, 1) / 1000);
    expect(candles.at(-1)?.[0]).toBe(Date.UTC(2026, 10, 30, 20) / 1000);
    candles.forEach((candle, index) => {
      expect(candle.every(Number.isFinite)).toBe(true);
      expect(candle[2]).toBeGreaterThanOrEqual(Math.max(candle[1], candle[4]));
      expect(candle[3]).toBeLessThanOrEqual(Math.min(candle[1], candle[4]));
      if (index) expect(candle[0] - candles[index - 1]![0]).toBe(14400);
    });
    const record = recordFor(coin);
    expect(record.trades.length).toBeGreaterThan(0);
    expect(Number.isFinite(record.benchmarkPct)).toBe(true);
    expect(record.first.trades + record.later.trades).toBe(record.all.trades);
    record.trades.forEach((executed) => {
      expect(executed.exitTime).toBeGreaterThanOrEqual(executed.entryTime);
      expect(executed.positionSizePct).toBeGreaterThanOrEqual(0);
      expect(executed.positionSizePct).toBeLessThanOrEqual(DEFAULT_RULES.maxPositionPct);
      expect(executed.net).toBeCloseTo(executed.positionNet * executed.positionSizePct / 100, 12);
    });
  });

  it("chooses each fold from its past only and never counts a trade twice", () => {
    const candles = bundledCandles("BTC").slice(0, 1200);
    const result = walkForward(candles);
    expect(result.folds).toHaveLength(3);
    expect(result.candidatesTested).toBe(486 * 3);
    result.folds.forEach((fold) => {
      const selection = selectParameters(candles.filter((candle) => candle[0] < fold.startTime));
      expect(fold.rules).toEqual(selection.rules);
    });
    const altered = candles.map((candle, index): Candle => index < 600 ? candle : [candle[0], 100, 101, 99, 100]);
    const changed = walkForward(altered);
    expect(changed.folds[0]).toEqual(result.folds[0]);
    expect(new Set(result.trades.map((executed) => executed.entryTime)).size).toBe(result.trades.length);
    expect(result.stats.trades).toBe(result.folds.reduce((sum, fold) => sum + fold.stats.trades, 0));
    result.trades.forEach((executed) => {
      expect(result.folds.filter((fold) => executed.entryTime >= fold.startTime && (fold.endTime === null || executed.exitTime < fold.endTime))).toHaveLength(1);
    });
  });

  it("computes bootstrap tails, compounding and loss probability from observed returns", () => {
    expect(stressTest([trade(-0.1), trade(-0.1)], 100)).toEqual({
      simulations: 100, medianReturnPct: expect.closeTo(-19, 8), p05ReturnPct: expect.closeTo(-19, 8),
      p95DrawdownPct: expect.closeTo(19, 8), lossProbabilityPct: 100,
    });
    const mixed = stressTest([trade(-0.1), trade(0.2)], 400, 42);
    expect(mixed.p05ReturnPct).toBeLessThan(mixed.medianReturnPct);
    expect(mixed.lossProbabilityPct).toBeGreaterThan(0);
    expect(mixed.lossProbabilityPct).toBeLessThan(100);
    expect(stressTest([]).simulations).toBe(0);
  });

  it("exports UTC times and keeps position and equity returns separate", () => {
    const csv = tradesToCsv("BTC", [{ ...trade(0.005), positionNet: 0.02, positionSizePct: 25 }]);
    const lines = csv.trimEnd().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("coin,entry_time,side,entry,exit_time,exit,reason,position_size_pct,position_net_pct,equity_net_pct");
    expect(lines[1]).toBe("BTC,1970-01-01T00:00:01.000Z,long,100,1970-01-01T00:00:02.000Z,101,TIME,25.0000,2.000000,0.500000");
    expect(tradesToCsv("ETH", []).trimEnd().split("\n")).toHaveLength(1);
  });
});
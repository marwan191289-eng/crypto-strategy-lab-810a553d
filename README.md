# Crypto Strategy Lab

WARROOM is a personal crypto-strategy research web application. It is for backtesting and simulation only: it does not place orders, hold funds, or promise profitability.

## Research features

- BTC and ETH four-hour strategy records, yearly results, equity curves and buy-and-hold comparison.
- Risk-based position sizing with a notional exposure cap, fees, slippage, loss-streak metrics and conservative stop-first handling.
- A 486-candidate parameter search using 2022–2025 training data; 2026 is evaluated separately.
- Three anchored walk-forward folds: each selects parameters from earlier candles and measures the next block.
- Deterministic bootstrap resampling of observed trade returns, including tail returns, drawdown and loss probability.
- CSV downloads from both the lab and each coin's record. Lab exports reflect the currently selected rules.
- Public Binance market data for the live desk, with a visible fallback that leaves historical research available.
- Arabic, English and Turkish interfaces.

## Data and limitations

The imported bundle contains 10,770 candles per coin, from 2022-01-01 00:00 UTC through 2026-11-30 20:00 UTC. Counts, spacing and OHLC consistency are tested; original market-data provenance has not been independently audited.

Parameter search and repeated inspection can still introduce selection bias. Bootstrap resampling is a sensitivity exercise, not a forecast. Open positions are not counted as completed trades; positions still open at a walk-forward boundary are excluded from that fold's completed-trade results. Funding, taxes, liquidity and real execution are not fully modeled. Historical and simulated returns do not guarantee future returns.

## Development

The app uses React, TypeScript, TanStack Start/Router/Query and Tailwind CSS. No application accounts, private service keys or database are required for the current research flows.

```sh
bun install
bun run dev
bun run test --maxWorkers=2
```

## Verification — 2026-12-28

- Build checks passed and all 10 tests passed.
- Browser checks at 1280×1800 passed for the overview, lab, rules and both coin records.
- The optimizer, three walk-forward folds, bootstrap panel, rule reset and all three languages were exercised.
- Actual CSV downloads were saved and parsed for BTC and ETH from both lab and record pages; position/equity return consistency was checked.
- Actual Binance loading succeeded. Insufficient-history failure was simulated through refresh and showed the historical-research fallback.
- The first market-data snapshot is carried into the browser, and local update-time display is deferred until hydration. A non-UTC browser (Asia/Dubai) passed without console or page errors.

Verification covers the development preview, not a published deployment or iOS Safari. The migration ledger is in `.lovable/migrate-external-project/ledger.json`; completed tasks are in `roadmap.md`.

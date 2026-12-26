import type { Coin } from "./record";
import type { Trade } from "./strategy";

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function tradesToCsv(coin: Coin, trades: Trade[]): string {
  const header = ["coin", "entry_time", "side", "entry", "exit_time", "exit", "reason", "position_size_pct", "position_net_pct", "equity_net_pct"];
  const rows = trades.map((trade) => [
    coin,
    new Date(trade.entryTime * 1000).toISOString(),
    trade.side,
    trade.entry,
    new Date(trade.exitTime * 1000).toISOString(),
    trade.exit,
    trade.reason,
    trade.positionSizePct.toFixed(4),
    (trade.positionNet * 100).toFixed(6),
    (trade.net * 100).toFixed(6),
  ]);
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\n") + "\n";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function deliverFile(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}

export function downloadTrades(coin: Coin, trades: Trade[]): void {
  const blob = new Blob([tradesToCsv(coin, trades)], { type: "text/csv;charset=utf-8" });
  void deliverFile(blob, `warroom-${coin.toLowerCase()}-trades.csv`);
}

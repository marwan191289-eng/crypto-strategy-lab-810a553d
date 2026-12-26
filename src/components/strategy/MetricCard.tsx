import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  caption,
  tone = "default",
}: {
  label: string;
  value: string;
  caption?: string;
  tone?: "default" | "positive" | "negative" | "warning";
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-2 font-display text-3xl font-semibold tabular-nums text-foreground",
          tone === "positive" && "text-success",
          tone === "negative" && "text-destructive",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </p>
      {caption ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{caption}</p> : null}
    </div>
  );
}

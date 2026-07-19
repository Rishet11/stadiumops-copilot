import type { Severity, Zone, ZoneMetrics } from "@/lib/types";

const SEVERITY_BG: Record<Severity, string> = {
  low: "bg-ok/10 border-ok/40",
  medium: "bg-warn/10 border-warn/40",
  high: "bg-danger/10 border-danger/40",
  critical: "bg-critical/15 border-critical/60",
};

const SEVERITY_TEXT: Record<Severity, string> = {
  low: "text-ok",
  medium: "text-warn",
  high: "text-danger",
  critical: "text-critical",
};

const SEVERITY_WORD: Record<Severity, string> = {
  low: "low density",
  medium: "moderate density",
  high: "high density",
  critical: "critical density",
};

interface ZoneCardProps {
  zone: Zone;
  metrics: ZoneMetrics;
}

export function ZoneCard({ zone, metrics }: ZoneCardProps) {
  const pct = Math.round(metrics.densityRatio * 100);
  return (
    <div
      className={`rounded-lg border p-3 ${SEVERITY_BG[metrics.severity]}`}
      role="group"
      aria-label={`${zone.name}: ${zone.occupancy} of ${zone.capacity} occupied, ${pct}% density, ${SEVERITY_WORD[metrics.severity]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold">{zone.name}</p>
        <span className={`text-xs font-bold ${SEVERITY_TEXT[metrics.severity]}`}>{pct}%</span>
      </div>
      <p className="text-xs text-[var(--muted)]">
        {zone.occupancy.toLocaleString()} / {zone.capacity.toLocaleString()}
      </p>
      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/10"
        role="presentation"
      >
        <div
          className={`h-full ${SEVERITY_TEXT[metrics.severity]} bg-current`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] uppercase tracking-wide text-[var(--muted)]">
        {SEVERITY_WORD[metrics.severity]}
      </p>
    </div>
  );
}

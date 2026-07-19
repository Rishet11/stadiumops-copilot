import type { Severity } from "@/lib/types";

const SEVERITY_STYLES: Record<Severity, string> = {
  low: "bg-ok/15 text-ok border-ok/40",
  medium: "bg-warn/15 text-warn border-warn/40",
  high: "bg-danger/15 text-danger border-danger/40",
  critical: "bg-critical/15 text-critical border-critical/50",
};

const SEVERITY_LABEL: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export function severityLabel(severity: Severity): string {
  return SEVERITY_LABEL[severity];
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${SEVERITY_STYLES[severity]}`}
    >
      {SEVERITY_LABEL[severity]}
    </span>
  );
}

import type { Incident } from "@/lib/types";
import { SeverityBadge } from "./SeverityBadge";

const STATUS_LABEL: Record<Incident["status"], string> = {
  open: "Open",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
};

interface IncidentRowProps {
  incident: Incident;
  zoneName: string;
}

export function IncidentRow({ incident, zoneName }: IncidentRowProps) {
  return (
    <li className="border-b border-[var(--border)] py-2 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium capitalize">{incident.type}</span>
        <SeverityBadge severity={incident.severity} />
      </div>
      <p className="text-xs text-[var(--muted)]">
        {zoneName} · {STATUS_LABEL[incident.status]}
      </p>
      <p className="text-sm">{incident.description}</p>
    </li>
  );
}

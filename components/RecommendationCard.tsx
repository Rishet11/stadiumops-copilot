import type { Recommendation } from "@/lib/types";
import { SeverityBadge } from "./SeverityBadge";

const ACTION_LABEL: Record<Recommendation["action"], string> = {
  open_gate: "Open Gate",
  close_gate: "Close Gate",
  reroute_crowd: "Reroute Crowd",
  dispatch_staff: "Dispatch Staff",
  escalate_incident: "Escalate Incident",
  hold_entry: "Hold Entry",
};

interface RecommendationCardProps {
  recommendation: Recommendation;
  rank: number;
}

export function RecommendationCard({ recommendation, rank }: RecommendationCardProps) {
  const isTop = rank === 1;
  return (
    <li
      className={`rounded-lg border p-3 ${
        isTop ? "border-danger/50 bg-danger/5 ring-1 ring-danger/30" : "bg-[var(--panel)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[var(--muted)]">#{rank} · {ACTION_LABEL[recommendation.action]}</span>
          <h3 className="text-sm font-semibold">{recommendation.title}</h3>
        </div>
        <SeverityBadge severity={recommendation.severity} />
      </div>
      <p className="mt-1 text-sm text-[var(--muted)]">{recommendation.reason}</p>
      {recommendation.suggestedStaffCount ? (
        <p className="mt-1 text-xs text-[var(--muted)]">
          Suggested staff: {recommendation.suggestedStaffCount}
        </p>
      ) : null}
    </li>
  );
}

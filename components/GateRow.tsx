import type { Gate } from "@/lib/types";

export function GateRow({ gate }: { gate: Gate }) {
  const isOpen = gate.status === "open";
  return (
    <li className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-2 last:border-0">
      <div className="flex items-center gap-2">
        <span
          className={`h-2.5 w-2.5 rounded-full ${isOpen ? "bg-ok" : "bg-danger"}`}
          aria-hidden="true"
        />
        <span className="text-sm font-medium">{gate.name}</span>
        <span className="text-xs text-[var(--muted)]">({isOpen ? "Open" : "Closed"})</span>
      </div>
      <span className="text-sm tabular-nums" aria-label={`Queue length ${gate.queueLength}`}>
        Queue: {gate.queueLength}
      </span>
    </li>
  );
}

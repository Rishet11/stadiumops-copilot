import type { CopilotContext, StadiumState } from "@/lib/types";
import { computeRecommendations, computeZoneMetrics } from "@/lib/engine";

/**
 * Build the compact, structured context handed to the LLM copilot.
 * Contains only derived operational facts (no ids the model doesn't need, no secrets).
 */
export function buildCopilotContext(state: StadiumState): CopilotContext {
  const metricByZone = new Map(
    computeZoneMetrics(state).map((m) => [m.zoneId, m]),
  );
  const zoneName = new Map(state.zones.map((z) => [z.id, z.name]));

  return {
    eventName: state.eventName,
    clockLabel: state.clockLabel,
    tick: state.tick,
    zones: state.zones.map((z) => ({
      name: z.name,
      type: z.type,
      occupancy: z.occupancy,
      capacity: z.capacity,
      densityRatio: Number((metricByZone.get(z.id)?.densityRatio ?? 0).toFixed(2)),
    })),
    gates: state.gates.map((g) => ({
      name: g.name,
      status: g.status,
      queueLength: g.queueLength,
    })),
    incidents: state.incidents
      .filter((i) => i.status !== "resolved")
      .map((i) => ({
        type: i.type,
        severity: i.severity,
        zone: zoneName.get(i.zoneId) ?? i.zoneId,
        status: i.status,
        description: i.description,
      })),
    recommendations: computeRecommendations(state)
      .slice(0, 5)
      .map((r) => ({
        title: r.title,
        action: r.action,
        severity: r.severity,
        reason: r.reason,
      })),
  };
}

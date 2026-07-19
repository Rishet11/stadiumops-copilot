import type {
  Gate,
  Incident,
  Recommendation,
  Severity,
  StadiumState,
  StaffRole,
  Zone,
  ZoneMetrics,
} from "@/lib/types";

const SEVERITY_RANK: Record<Severity, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

function densitySeverity(ratio: number): Severity {
  if (ratio < 0.7) return "low";
  if (ratio < 0.9) return "medium";
  if (ratio < 1.05) return "high";
  return "critical";
}

export function computeZoneMetrics(state: StadiumState): ZoneMetrics[] {
  return state.zones.map((z) => {
    const densityRatio = z.capacity > 0 ? z.occupancy / z.capacity : 0;
    return {
      zoneId: z.id,
      densityRatio,
      severity: densitySeverity(densityRatio),
    };
  });
}

/** Map an incident type to the staff role that should respond. */
function roleForIncident(type: Incident["type"]): StaffRole {
  switch (type) {
    case "medical":
      return "medical";
    case "security":
      return "security";
    case "technical":
      return "maintenance";
    case "congestion":
    case "weather":
    default:
      return "steward";
  }
}

function staffCountForSeverity(severity: Severity, available: number): number {
  const want = { low: 1, medium: 2, high: 3, critical: 5 }[severity];
  return Math.max(1, Math.min(want, available || want));
}

function pct(ratio: number): number {
  return Math.round(ratio * 100);
}

/**
 * Pure decision engine. Turns the current stadium state into ranked, explainable
 * operations recommendations. No side effects, no randomness.
 */
export function computeRecommendations(state: StadiumState): Recommendation[] {
  const recs: Recommendation[] = [];
  const metrics = computeZoneMetrics(state);
  const metricByZone = new Map(metrics.map((m) => [m.zoneId, m]));
  const zoneById = new Map(state.zones.map((z) => [z.id, z]));

  // 1. Zone density pressure -> reroute / hold entry.
  for (const z of state.zones) {
    const m = metricByZone.get(z.id);
    if (!m) continue;
    if (m.severity === "high" || m.severity === "critical") {
      const base = m.severity === "critical" ? 90 : 70;
      recs.push({
        id: `rec-density-${z.id}`,
        action: "reroute_crowd",
        title: `Reroute crowd away from ${z.name}`,
        reason: `${z.name} is at ${pct(m.densityRatio)}% of capacity (${z.occupancy}/${z.capacity}). Redirect arriving spectators to lower-density areas.`,
        severity: m.severity,
        priorityScore: base + Math.round(m.densityRatio * 10),
        zoneId: z.id,
      });
      if (m.severity === "critical") {
        recs.push({
          id: `rec-hold-${z.id}`,
          action: "hold_entry",
          title: `Hold entry into ${z.name}`,
          reason: `${z.name} exceeds safe density at ${pct(m.densityRatio)}%. Pause inflow until it clears.`,
          severity: "critical",
          priorityScore: 95 + Math.round(m.densityRatio * 5),
          zoneId: z.id,
        });
      }
    }
  }

  // 2. Gate management: open a closed gate when a same-zone gate is overloaded;
  //    consider closing a gate feeding an already-critical zone.
  const gatesByZone = groupBy(state.gates, (g) => g.zoneId);
  for (const [zoneId, gates] of gatesByZone) {
    const zone = zoneById.get(zoneId);
    const m = metricByZone.get(zoneId);
    const longQueue = gates.find((g) => g.status === "open" && g.queueLength > 150);
    const closedGate = gates.find((g) => g.status === "closed");
    if (longQueue && closedGate && (!m || m.severity !== "critical")) {
      recs.push({
        id: `rec-open-${closedGate.id}`,
        action: "open_gate",
        title: `Open ${closedGate.name}`,
        reason: `${longQueue.name} has ${longQueue.queueLength} people queued for ${zone?.name ?? zoneId}. Opening ${closedGate.name} adds ${closedGate.throughputPerMin}/min of throughput.`,
        severity: longQueue.queueLength > 300 ? "high" : "medium",
        priorityScore: 55 + Math.min(30, Math.round(longQueue.queueLength / 10)),
        gateId: closedGate.id,
        zoneId,
      });
    }
    if (m && m.severity === "critical") {
      const openGate = gates.find((g) => g.status === "open");
      if (openGate) {
        recs.push({
          id: `rec-close-${openGate.id}`,
          action: "close_gate",
          title: `Temporarily close ${openGate.name}`,
          reason: `${zone?.name ?? zoneId} is critically full at ${pct(m.densityRatio)}%. Closing ${openGate.name} stops further inflow while crowds disperse.`,
          severity: "critical",
          priorityScore: 88,
          gateId: openGate.id,
          zoneId,
        });
      }
    }
  }

  // 3. Incident response: escalate + dispatch matched staff.
  const openIncidents = state.incidents.filter((i) => i.status !== "resolved");
  for (const inc of openIncidents) {
    const zone = zoneById.get(inc.zoneId);
    const role = roleForIncident(inc.type);
    const available = state.staff
      .filter((s) => s.role === role && s.status === "available")
      .reduce((sum, s) => sum + s.count, 0);
    const incidentPriority = 60 + SEVERITY_RANK[inc.severity] * 12;

    recs.push({
      id: `rec-escalate-${inc.id}`,
      action: "escalate_incident",
      title: `Escalate ${inc.severity} ${inc.type} incident in ${zone?.name ?? inc.zoneId}`,
      reason: `${inc.description} Current status: ${inc.status}. Escalate to the control room for coordinated response.`,
      severity: inc.severity,
      priorityScore: incidentPriority + (inc.status === "open" ? 5 : 0),
      incidentId: inc.id,
      zoneId: inc.zoneId,
    });

    recs.push({
      id: `rec-dispatch-${inc.id}`,
      action: "dispatch_staff",
      title: `Dispatch ${role} to ${zone?.name ?? inc.zoneId}`,
      reason: `${inc.severity} ${inc.type} incident needs a ${role} response. ${available} ${role} personnel available.`,
      severity: inc.severity,
      priorityScore: incidentPriority + 2,
      incidentId: inc.id,
      zoneId: inc.zoneId,
      suggestedStaffCount: staffCountForSeverity(inc.severity, available),
    });
  }

  return recs.sort((a, b) => b.priorityScore - a.priorityScore);
}

function groupBy<T, K>(items: T[], keyFn: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = keyFn(item);
    const arr = map.get(k);
    if (arr) arr.push(item);
    else map.set(k, [item]);
  }
  return map;
}

// Re-export so gates typing stays available to consumers importing from the engine.
export type { Gate, Zone };

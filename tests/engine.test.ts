import { describe, it, expect } from "vitest";
import { computeRecommendations, computeZoneMetrics } from "@/lib/engine";
import { createInitialState } from "@/lib/simulation";
import type { StadiumState } from "@/lib/types";

function baseState(overrides: Partial<StadiumState> = {}): StadiumState {
  return {
    tick: 0,
    clockLabel: "19:00",
    eventName: "Test Match",
    zones: [{ id: "z1", name: "Zone One", type: "concourse", capacity: 1000, occupancy: 500 }],
    gates: [],
    incidents: [],
    staff: [],
    ...overrides,
  };
}

describe("computeZoneMetrics", () => {
  it("classifies severity by density thresholds", () => {
    const state = baseState({
      zones: [
        { id: "a", name: "A", type: "seating", capacity: 100, occupancy: 60 }, // 0.60 low
        { id: "b", name: "B", type: "seating", capacity: 100, occupancy: 80 }, // 0.80 medium
        { id: "c", name: "C", type: "seating", capacity: 100, occupancy: 100 }, // 1.00 high
        { id: "d", name: "D", type: "seating", capacity: 100, occupancy: 120 }, // 1.20 critical
      ],
    });
    const m = computeZoneMetrics(state);
    expect(m.map((x) => x.severity)).toEqual(["low", "medium", "high", "critical"]);
  });

  it("handles zero capacity without dividing by zero", () => {
    const state = baseState({
      zones: [{ id: "z", name: "Z", type: "exit", capacity: 0, occupancy: 10 }],
    });
    expect(computeZoneMetrics(state)[0].densityRatio).toBe(0);
  });
});

describe("computeRecommendations", () => {
  it("returns no recommendations for a calm stadium", () => {
    const recs = computeRecommendations(baseState());
    expect(recs.length).toBe(0);
  });

  it("recommends rerouting for an overcrowded zone", () => {
    const state = baseState({
      zones: [{ id: "z1", name: "Zone One", type: "concourse", capacity: 1000, occupancy: 1100 }],
    });
    const recs = computeRecommendations(state);
    const reroute = recs.find((r) => r.action === "reroute_crowd");
    expect(reroute).toBeDefined();
    expect(["high", "critical"]).toContain(reroute!.severity);
    expect(recs.some((r) => r.action === "hold_entry")).toBe(true); // critical -> hold
  });

  it("recommends opening a closed gate when a same-zone gate is overloaded", () => {
    const state = baseState({
      gates: [
        { id: "go", name: "Gate Open", status: "open", queueLength: 220, throughputPerMin: 200, zoneId: "z1" },
        { id: "gc", name: "Gate Closed", status: "closed", queueLength: 0, throughputPerMin: 200, zoneId: "z1" },
      ],
    });
    const recs = computeRecommendations(state);
    const open = recs.find((r) => r.action === "open_gate");
    expect(open).toBeDefined();
    expect(open!.gateId).toBe("gc");
  });

  it("escalates and dispatches matched staff for an open critical incident", () => {
    const state = baseState({
      incidents: [
        {
          id: "inc1",
          type: "medical",
          severity: "critical",
          zoneId: "z1",
          description: "Collapse in stand.",
          status: "open",
          createdTick: 0,
        },
      ],
      staff: [{ id: "s1", role: "medical", status: "available", zoneId: "z1", count: 4 }],
    });
    const recs = computeRecommendations(state);
    const escalate = recs.find((r) => r.action === "escalate_incident");
    const dispatch = recs.find((r) => r.action === "dispatch_staff");
    expect(escalate).toBeDefined();
    expect(dispatch).toBeDefined();
    expect(dispatch!.suggestedStaffCount).toBeGreaterThan(0);
    // A critical incident should rank at/near the very top.
    expect(recs[0].severity).toBe("critical");
  });

  it("returns recommendations sorted by priorityScore descending", () => {
    let state = createInitialState(3);
    // Force pressure so there is something to rank.
    state = {
      ...state,
      zones: state.zones.map((z, i) =>
        i === 0 ? { ...z, occupancy: Math.round(z.capacity * 1.2) } : z,
      ),
    };
    const recs = computeRecommendations(state);
    for (let i = 1; i < recs.length; i++) {
      expect(recs[i - 1].priorityScore).toBeGreaterThanOrEqual(recs[i].priorityScore);
    }
  });
});

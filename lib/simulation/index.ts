import type {
  Gate,
  Incident,
  IncidentType,
  StadiumState,
  StaffUnit,
  Zone,
} from "@/lib/types";
import { mulberry32, randInt } from "@/lib/simulation/rng";

const ZONE_BLUEPRINT: Array<Pick<Zone, "id" | "name" | "type" | "capacity">> = [
  { id: "z-north-ent", name: "North Entrance", type: "entrance", capacity: 1200 },
  { id: "z-west-conc", name: "West Concourse", type: "concourse", capacity: 2500 },
  { id: "z-lower-bowl", name: "Lower Bowl", type: "seating", capacity: 18000 },
  { id: "z-upper-bowl", name: "Upper Bowl", type: "seating", capacity: 14000 },
  { id: "z-food-court", name: "Food Court", type: "concession", capacity: 900 },
  { id: "z-south-exit", name: "South Exit", type: "exit", capacity: 1500 },
];

const GATE_BLUEPRINT: Array<Pick<Gate, "id" | "name" | "zoneId" | "throughputPerMin">> = [
  { id: "g-a", name: "Gate A", zoneId: "z-north-ent", throughputPerMin: 220 },
  { id: "g-b", name: "Gate B", zoneId: "z-north-ent", throughputPerMin: 200 },
  { id: "g-c", name: "Gate C", zoneId: "z-west-conc", throughputPerMin: 260 },
  { id: "g-d", name: "Gate D", zoneId: "z-south-exit", throughputPerMin: 240 },
];

const INCIDENT_TYPES: IncidentType[] = [
  "medical",
  "security",
  "congestion",
  "weather",
  "technical",
];

const INCIDENT_TEMPLATES: Record<IncidentType, string> = {
  medical: "Spectator reported unwell; first-aid requested.",
  security: "Unattended bag flagged by stewards.",
  congestion: "Crowd build-up slowing pedestrian flow.",
  weather: "Rain increasing; concourse footfall rising.",
  technical: "Turnstile scanner intermittently failing.",
};

function clockLabelForTick(tick: number): string {
  // Event clock starts at 19:00 and advances one minute per tick.
  const start = 19 * 60;
  const total = start + tick;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function createInitialState(seed: number): StadiumState {
  const rng = mulberry32(seed);

  const zones: Zone[] = ZONE_BLUEPRINT.map((z) => {
    const fill =
      z.type === "seating" ? 0.55 + rng() * 0.15 : 0.35 + rng() * 0.25;
    return { ...z, occupancy: Math.round(z.capacity * fill) };
  });

  const gates: Gate[] = GATE_BLUEPRINT.map((g, i) => ({
    ...g,
    status: i === GATE_BLUEPRINT.length - 1 ? "closed" : "open",
    queueLength: randInt(rng, 20, 180),
  }));

  const staff: StaffUnit[] = [
    { id: "s-sec-1", role: "security", status: "available", zoneId: "z-north-ent", count: 6 },
    { id: "s-sec-2", role: "security", status: "available", zoneId: "z-west-conc", count: 4 },
    { id: "s-med-1", role: "medical", status: "available", zoneId: "z-lower-bowl", count: 3 },
    { id: "s-stw-1", role: "steward", status: "available", zoneId: "z-west-conc", count: 8 },
    { id: "s-mnt-1", role: "maintenance", status: "available", zoneId: "z-food-court", count: 2 },
  ];

  const incidents: Incident[] = [];
  if (rng() < 0.5) {
    incidents.push(makeIncident(rng, zones, 0));
  }

  return {
    tick: 0,
    clockLabel: clockLabelForTick(0),
    eventName: "Quarter-Final: North FC vs South United",
    zones,
    gates,
    incidents,
    staff,
  };
}

function makeIncident(
  rng: () => number,
  zones: Zone[],
  tick: number,
): Incident {
  const type = INCIDENT_TYPES[randInt(rng, 0, INCIDENT_TYPES.length - 1)];
  const zone = zones[randInt(rng, 0, zones.length - 1)];
  const roll = rng();
  const severity =
    roll > 0.9 ? "critical" : roll > 0.7 ? "high" : roll > 0.4 ? "medium" : "low";
  return {
    id: `inc-${tick}-${Math.floor(rng() * 100000)}`,
    type,
    severity,
    zoneId: zone.id,
    description: INCIDENT_TEMPLATES[type],
    status: "open",
    createdTick: tick,
  };
}

export function tickState(state: StadiumState, seed: number): StadiumState {
  const rng = mulberry32(seed + state.tick);
  const nextTick = state.tick + 1;

  // Gates: queues fluctuate; open gates process their queue into the fed zone.
  const admitted = new Map<string, number>();
  const gates: Gate[] = state.gates.map((g) => {
    const arrivals = randInt(rng, 0, 90);
    let queueLength = g.queueLength + arrivals;
    if (g.status === "open") {
      const processed = Math.min(queueLength, g.throughputPerMin);
      queueLength -= processed;
      admitted.set(g.zoneId, (admitted.get(g.zoneId) ?? 0) + processed);
    }
    return { ...g, queueLength: Math.max(0, queueLength) };
  });

  // Zones: fed zones gain admitted crowd; others drift slightly. Clamp to <=1.4x capacity.
  const zones: Zone[] = state.zones.map((z) => {
    const inflow = admitted.get(z.id) ?? 0;
    const drift = randInt(rng, -60, 60);
    const raw = z.occupancy + inflow + drift;
    const max = Math.round(z.capacity * 1.4);
    return { ...z, occupancy: Math.max(0, Math.min(max, raw)) };
  });

  // Incidents: small chance of a new one; existing may progress toward resolution.
  const incidents: Incident[] = state.incidents.map((inc) => {
    if (inc.status === "resolved") return inc;
    const r = rng();
    if (inc.status === "open" && r < 0.35) return { ...inc, status: "acknowledged" };
    if (inc.status === "acknowledged" && r < 0.3) return { ...inc, status: "resolved" };
    return inc;
  });
  if (rng() < 0.18) {
    incidents.push(makeIncident(rng, zones, nextTick));
  }

  return {
    ...state,
    tick: nextTick,
    clockLabel: clockLabelForTick(nextTick),
    gates,
    zones,
    incidents,
  };
}

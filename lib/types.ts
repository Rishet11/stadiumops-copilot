/**
 * Shared domain contract for StadiumOps Copilot.
 * Every module (simulation, engine, API, UI) builds against these types.
 * Keep this file dependency-free.
 */

export type Severity = "low" | "medium" | "high" | "critical";

export type ZoneType =
  | "entrance"
  | "concourse"
  | "seating"
  | "concession"
  | "exit";

export interface Zone {
  id: string;
  name: string;
  type: ZoneType;
  capacity: number;
  /** Current people count in the zone. */
  occupancy: number;
}

export type GateStatus = "open" | "closed";

export interface Gate {
  id: string;
  name: string;
  status: GateStatus;
  /** People currently queued at the gate. */
  queueLength: number;
  /** People the gate can process per minute when open. */
  throughputPerMin: number;
  /** Zone this gate feeds into. */
  zoneId: string;
}

export type IncidentType =
  | "medical"
  | "security"
  | "congestion"
  | "weather"
  | "technical";

export type IncidentStatus = "open" | "acknowledged" | "resolved";

export interface Incident {
  id: string;
  type: IncidentType;
  severity: Severity;
  zoneId: string;
  description: string;
  status: IncidentStatus;
  /** Simulation tick at which the incident was raised. */
  createdTick: number;
}

export type StaffRole = "security" | "medical" | "steward" | "maintenance";
export type StaffStatus = "available" | "dispatched";

export interface StaffUnit {
  id: string;
  role: StaffRole;
  status: StaffStatus;
  /** Zone the unit is currently assigned to. */
  zoneId: string;
  /** Number of personnel in this unit. */
  count: number;
}

/** Full snapshot of the stadium at one simulation tick. */
export interface StadiumState {
  tick: number;
  /** Human-readable clock label, e.g. "19:42". Presentation only. */
  clockLabel: string;
  eventName: string;
  zones: Zone[];
  gates: Gate[];
  incidents: Incident[];
  staff: StaffUnit[];
}

export type RecommendationAction =
  | "open_gate"
  | "close_gate"
  | "reroute_crowd"
  | "dispatch_staff"
  | "escalate_incident"
  | "hold_entry";

export interface Recommendation {
  id: string;
  action: RecommendationAction;
  title: string;
  /** Plain-language justification grounded in current state. */
  reason: string;
  severity: Severity;
  /** Higher = more urgent. Engine ranks by this. */
  priorityScore: number;
  zoneId?: string;
  gateId?: string;
  incidentId?: string;
  /** Suggested personnel count to dispatch, if applicable. */
  suggestedStaffCount?: number;
}

/** Derived, read-only metrics for a zone. */
export interface ZoneMetrics {
  zoneId: string;
  /** occupancy / capacity, clamped 0..1+ (can exceed 1 when over capacity). */
  densityRatio: number;
  severity: Severity;
}

/** Compact structured context handed to the LLM copilot (no secrets, no raw objects the model shouldn't see). */
export interface CopilotContext {
  eventName: string;
  clockLabel: string;
  tick: number;
  zones: Array<{ name: string; type: ZoneType; occupancy: number; capacity: number; densityRatio: number }>;
  gates: Array<{ name: string; status: GateStatus; queueLength: number }>;
  incidents: Array<{ type: IncidentType; severity: Severity; zone: string; status: IncidentStatus; description: string }>;
  recommendations: Array<{ title: string; action: RecommendationAction; severity: Severity; reason: string }>;
}

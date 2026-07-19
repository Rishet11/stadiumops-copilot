"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createInitialState, tickState } from "@/lib/simulation";
import { computeRecommendations, computeZoneMetrics } from "@/lib/engine";
import { buildCopilotContext } from "@/lib/context";
import { Panel } from "@/components/Panel";
import { ZoneCard } from "@/components/ZoneCard";
import { GateRow } from "@/components/GateRow";
import { IncidentRow } from "@/components/IncidentRow";
import { RecommendationCard } from "@/components/RecommendationCard";
import { CopilotPanel } from "@/components/CopilotPanel";

const SEED = 42;
const TICK_INTERVAL_MS = 4000;

export default function DashboardPage() {
  const [state, setState] = useState(() => createInitialState(SEED));
  const [tickCount, setTickCount] = useState(0);
  const [paused, setPaused] = useState(false);
  const tickCountRef = useRef(tickCount);
  tickCountRef.current = tickCount;

  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      setTickCount((prev) => prev + 1);
    }, TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [paused]);

  useEffect(() => {
    if (tickCount === 0) return;
    setState((prev) => tickState(prev, tickCount));
  }, [tickCount]);

  function handleStep() {
    const nextCount = tickCountRef.current + 1;
    setTickCount(nextCount);
  }

  const zoneMetrics = useMemo(() => computeZoneMetrics(state), [state]);
  const zoneMetricsById = useMemo(
    () => new Map(zoneMetrics.map((m) => [m.zoneId, m])),
    [zoneMetrics],
  );
  const zoneNameById = useMemo(
    () => new Map(state.zones.map((z) => [z.id, z.name])),
    [state.zones],
  );
  const recommendations = useMemo(() => computeRecommendations(state), [state]);
  const copilotContext = useMemo(() => buildCopilotContext(state), [state]);

  const totalOccupancy = useMemo(
    () => state.zones.reduce((sum, z) => sum + z.occupancy, 0),
    [state.zones],
  );

  return (
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-6 p-4 sm:p-6">
      <header className="rounded-lg border bg-[var(--panel)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">{state.eventName}</h1>
            <p className="text-sm text-[var(--muted)]">
              Clock: <span className="tabular-nums">{state.clockLabel}</span> · Tick {state.tick}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium"
              role="status"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${paused ? "bg-warn" : "bg-ok"}`}
                aria-hidden="true"
              />
              {paused ? "Paused" : "Live"}
            </span>
            <span className="text-sm">
              Total occupancy:{" "}
              <strong className="tabular-nums">{totalOccupancy.toLocaleString()}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-black/5"
            >
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={handleStep}
              className="rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-black/5"
            >
              Step
            </button>
          </div>
        </div>
      </header>

      <Panel title="Zone Heatmap" id="zones">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {state.zones.map((zone) => {
            const metrics = zoneMetricsById.get(zone.id);
            if (!metrics) return null;
            return <ZoneCard key={zone.id} zone={zone} metrics={metrics} />;
          })}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Gates" id="gates">
          <ul>
            {state.gates.map((gate) => (
              <GateRow key={gate.id} gate={gate} />
            ))}
          </ul>
        </Panel>

        <Panel title="Incidents" id="incidents">
          {state.incidents.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No active incidents.</p>
          ) : (
            <ul>
              {state.incidents.map((incident) => (
                <IncidentRow
                  key={incident.id}
                  incident={incident}
                  zoneName={zoneNameById.get(incident.zoneId) ?? incident.zoneId}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recommendations" id="recommendations" live>
        {recommendations.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No recommendations right now.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {recommendations.map((rec, idx) => (
              <RecommendationCard key={rec.id} recommendation={rec} rank={idx + 1} />
            ))}
          </ol>
        )}
      </Panel>

      <Panel title="Copilot" id="copilot" live>
        <CopilotPanel context={copilotContext} />
      </Panel>
    </main>
  );
}

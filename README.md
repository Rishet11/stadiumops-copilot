# StadiumOps Copilot

A real-time operations assistant that turns live stadium data into ranked, explainable action recommendations, and answers operator questions grounded in that same data.

**Challenge:** Smart Stadiums & Tournament Operations, Prompt Wars (Google x Hack2skill)

## Problem

Large stadiums during a tournament are a high-density, high-stakes environment. Crowds bottleneck at gates and concourses, incidents (medical, security, weather, technical) happen without warning, and staff are a limited resource that has to be moved to where risk is highest, fast. An operations control room usually has dashboards full of numbers but no layer that turns those numbers into "do this next, and here is why." A wrong or late call, holding a gate open too long, missing a rising queue, not dispatching staff to an emerging incident, translates directly into crowd safety risk. StadiumOps Copilot exists to close that gap between raw operational data and a clear next action.

## Approach & Logic

The system is built in three layers, deliberately separated so that safety-relevant decisions never depend on a language model's judgment.

**1. Deterministic simulation.** A seeded generator produces a `StadiumState` snapshot every tick (zones, gates, incidents, staff), evolving occupancy, queues, and incidents in a reproducible way. Same seed, same run, every time. This stands in for real sensor and ticketing feeds and makes the demo reliable regardless of network or API availability.

**2. Pure, testable decision engine.** A set of pure functions takes a `StadiumState` and returns a ranked list of `Recommendation` objects (open/close gate, reroute crowd, hold entry, dispatch staff, escalate incident), each with a severity, a priority score, and a plain-language reason grounded in the actual numbers (e.g. "Gate B queue at 340, throughput 40/min, zone density 92%"). This engine has no dependency on any LLM and is the actual source of truth for what the operator sees and what the copilot is allowed to talk about.

**3. LLM copilot as a grounded presentation layer.** A natural-language interface (Groq, model `openai/gpt-oss-120b`, called only from a Next.js API route) lets an operator ask things like "where is the biggest crowd risk right now?" The model receives a compact `CopilotContext` object built from the current state and the engine's recommendations, nothing else. It answers using only that context and can only reference the actions the engine already generated. It does not invent new actions, does not see raw internal objects, and is not the source of truth for what the ops team should do, it explains and surfaces what the engine already decided. If no API key is configured, a deterministic mock responder answers from the same context so the demo always works offline.

**Guardrails:** the copilot prompt restricts the model to the supplied context (no outside knowledge, no speculation about data it wasn't given), restricts suggested actions to the fixed `RecommendationAction` union the engine understands, and all model calls happen server-side so the API key is never sent to the browser.

## Architecture

```
lib/
  types.ts        shared domain contract: Zone, Gate, Incident, StaffUnit,
                   StadiumState, Recommendation, CopilotContext.
                   Every other module builds against these types.
  simulation/      seeded, deterministic tick-by-tick state generator.
  engine/          pure functions: StadiumState -> ranked Recommendation[].
                   No I/O, no LLM calls, fully unit-testable.
  context.ts       builds the compact CopilotContext sent to the LLM
                   (state + engine recommendations, nothing extra).

app/
  api/copilot/     server-side route handler. Calls Groq with the
                   CopilotContext; the GROQ_API_KEY never reaches the client.
                   Falls back to a deterministic mock responder with no key.
  (dashboard UI)   ticking view of zones/gates/incidents as a heatmap,
                   the live recommendation list, and the copilot chat panel.

tests/             Vitest unit tests, mainly against lib/engine and
                   lib/simulation since they are pure and deterministic.
```

## How It Works (User Flow)

1. The dashboard starts a simulation tick every few seconds; zone occupancy, gate queues, incidents, and staff status update on screen as a heatmap plus live lists.
2. On every tick, the decision engine recomputes and displays the current ranked recommendations (e.g. "Open Gate C", "Dispatch medical to Concourse 2"), each with its reason and severity.
3. The operator can ask the copilot a free-text question ("where is the biggest crowd risk right now?"). The copilot reads the same tick's context and recommendations and answers in plain language, citing the relevant zone, gate, or incident and pointing back to the matching suggested action.

## Getting Started

Prerequisites: Node 18+.

```bash
npm install
cp .env.example .env.local
# add GROQ_API_KEY in .env.local (free at https://console.groq.com/keys)
npm run dev
```

The app works with no `GROQ_API_KEY` set, it runs the copilot in deterministic mock mode so the full demo (simulation, engine, dashboard, and copilot Q&A) works without any external API call.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run test` | Run the Vitest test suite |
| `npm run typecheck` | TypeScript check with no emit |

## Evaluation Mapping

| Criterion | How it's addressed |
|---|---|
| Code Quality | Shared `lib/types.ts` contract, pure engine functions, layered folder structure with no circular deps |
| Security | Groq API key used only in `app/api/copilot` (server-side), never exposed to the client; copilot input validated before use; model restricted to a fixed action vocabulary and provided context |
| Efficiency | Simulation and engine are pure, synchronous, and O(zones+gates+incidents) per tick; no unnecessary re-renders or network calls in mock mode |
| Testing | Vitest unit tests over `lib/engine` and `lib/simulation`, deterministic seeds make assertions exact rather than fuzzy |
| Accessibility | ARIA labels on live-updating regions, full keyboard navigation for dashboard and copilot chat, `prefers-reduced-motion` respected for tick animations |
| Functionality | Full loop works end to end, live simulation, ranked explainable recommendations, and a grounded Q&A copilot, with or without an API key |
| UI/UX | Heatmap and recommendation list update in place without jarring re-layout, copilot answers are concise and reference the same data the operator already sees |

## Assumptions Made

- The simulation stands in for real stadium sensor, turnstile, and ticketing feeds; the data shape (`StadiumState`) is designed to be a realistic drop-in target for those systems later.
- The demo models a single event at a single venue, not multi-event or multi-venue coordination.
- Groq's free tier is assumed for the LLM copilot; the app degrades to deterministic mock mode without a key so functionality never depends on quota or connectivity during judging.

## Tech Stack

- Next.js (App Router) + TypeScript
- React
- Tailwind CSS
- Groq (`openai/gpt-oss-120b`) for the natural-language copilot, called server-side only
- Vitest for unit testing

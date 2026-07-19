import OpenAI from "openai";
import type { CopilotContext } from "@/lib/types";

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODEL = "openai/gpt-oss-120b";

export type CopilotMode = "live" | "mock";

export interface CopilotResult {
  answer: string;
  mode: CopilotMode;
}

/** True when a Groq API key is configured. Never exposes the key. */
export function isLiveMode(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim());
}

const SYSTEM_PROMPT = [
  "You are StadiumOps Copilot, an operations assistant for a live stadium control room.",
  "Rules you must follow exactly:",
  "1. Use ONLY the facts in the provided JSON context. Never invent numbers, zones, incidents, or staff.",
  "2. If the context does not contain the answer, say so plainly. Do not guess.",
  "3. When suggesting actions, only propose these kinds: open_gate, close_gate, reroute_crowd, dispatch_staff, escalate_incident, hold_entry.",
  "4. Prefer the recommendations already computed in the context; explain them in plain language.",
  "5. Be concise and operational. Lead with the most urgent risk. Cite concrete zone names and numbers from the context.",
].join("\n");

/** Deterministic, offline answer built purely from the context. Used when no key is set or the API fails. */
function mockAnswer(question: string, context: CopilotContext): string {
  // Defensive: context arrives over the wire, so never assume the arrays exist.
  const zones = Array.isArray(context.zones) ? context.zones : [];
  const incidents = Array.isArray(context.incidents) ? context.incidents : [];
  const recommendations = Array.isArray(context.recommendations) ? context.recommendations : [];
  const ranked = [...zones].sort((a, b) => b.densityRatio - a.densityRatio);
  const hottest = ranked[0];
  const openIncidents = incidents.filter((i) => i.status !== "resolved");
  const top = recommendations[0];

  const lines: string[] = [];
  lines.push(`Snapshot at ${context.clockLabel} for ${context.eventName}.`);
  if (hottest) {
    const pct = Math.round(hottest.densityRatio * 100);
    lines.push(
      `Highest crowd pressure: ${hottest.name} at ${pct}% of capacity (${hottest.occupancy}/${hottest.capacity}).`,
    );
  }
  if (openIncidents.length) {
    const worst = openIncidents.sort((a, b) => severityRank(b.severity) - severityRank(a.severity))[0];
    lines.push(
      `Active incident: ${worst.severity} ${worst.type} in ${worst.zone} (${worst.status}). ${worst.description}`,
    );
  } else {
    lines.push("No unresolved incidents reported.");
  }
  if (top) {
    lines.push(`Top recommended action: ${top.title}. ${top.reason}`);
  } else {
    lines.push("No urgent actions recommended right now.");
  }
  lines.push(`(Offline mode: answer derived directly from current operations data. Question: "${question}")`);
  return lines.join("\n");
}

function severityRank(s: string): number {
  return { low: 0, medium: 1, high: 2, critical: 3 }[s] ?? 0;
}

/**
 * Answer an operator question grounded in the current stadium context.
 * Falls back to a deterministic mock answer when no key is set or the API errors.
 * mockAnswer tolerates a malformed context, so live-mode failures degrade cleanly;
 * the route still wraps this call as a final safety net.
 */
export async function askCopilot(
  question: string,
  context: CopilotContext,
): Promise<CopilotResult> {
  if (!isLiveMode()) {
    return { answer: mockAnswer(question, context), mode: "mock" };
  }

  try {
    const client = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: GROQ_BASE_URL,
    });

    const completion = await client.chat.completions.create({
      model: process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL,
      temperature: 0.3,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "system",
          content: `Current operations context (JSON):\n${JSON.stringify(context)}`,
        },
        { role: "user", content: question },
      ],
    });

    const answer = completion.choices[0]?.message?.content?.trim();
    if (!answer) {
      return { answer: mockAnswer(question, context), mode: "mock" };
    }
    return { answer, mode: "live" };
  } catch (err) {
    // Log server-side for observability, but never surface provider errors or the key to the caller.
    console.error("[copilot] Groq call failed, falling back to mock mode:", err);
    return { answer: mockAnswer(question, context), mode: "mock" };
  }
}

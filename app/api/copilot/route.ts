import { askCopilot } from "@/lib/groq";
import type { CopilotContext } from "@/lib/types";

export const runtime = "nodejs";

const MAX_QUESTION_LENGTH = 1000;

/**
 * Structural check on the client-supplied context. The simulation runs in the
 * browser, so the context arrives over the wire; validate its shape before it
 * reaches the model or the mock responder rather than trusting it verbatim.
 */
function isValidContext(value: unknown): value is CopilotContext {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.eventName === "string" &&
    typeof c.clockLabel === "string" &&
    typeof c.tick === "number" &&
    Array.isArray(c.zones) &&
    Array.isArray(c.gates) &&
    Array.isArray(c.incidents) &&
    Array.isArray(c.recommendations)
  );
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const { question, context } = body as { question?: unknown; context?: unknown };

  if (typeof question !== "string" || question.trim().length === 0) {
    return Response.json({ error: "question_required" }, { status: 400 });
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return Response.json({ error: "question_too_long" }, { status: 400 });
  }
  if (!isValidContext(context)) {
    return Response.json({ error: "invalid_context" }, { status: 400 });
  }

  try {
    const { answer, mode } = await askCopilot(question, context);
    return Response.json({ answer, mode });
  } catch {
    return Response.json({ error: "copilot_failed" }, { status: 500 });
  }
}

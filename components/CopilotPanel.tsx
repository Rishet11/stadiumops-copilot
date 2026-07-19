"use client";

import { useId, useState } from "react";
import type { CopilotContext } from "@/lib/types";

const EXAMPLE_QUESTIONS = [
  "Where is the biggest crowd risk right now?",
  "Which gates should we open next?",
  "Summarize active incidents by severity.",
];

interface CopilotPanelProps {
  context: CopilotContext;
}

interface CopilotResult {
  answer: string;
  mode: "live" | "mock";
}

export function CopilotPanel({ context }: CopilotPanelProps) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<CopilotResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, context }),
      });
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      const data: CopilotResult = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong asking the copilot.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Ask the copilot a question
        </label>
        <input
          id={inputId}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about crowd risk, gates, incidents..."
          className="flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length === 0}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Asking..." : "Ask"}
        </button>
      </form>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Example questions">
        {EXAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q);
              void ask(q);
            }}
            className="rounded-full border px-3 py-1 text-xs text-[var(--muted)] hover:bg-black/5"
          >
            {q}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="min-h-[3rem] rounded-md border bg-black/5 p-3 text-sm">
        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : result ? (
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  result.mode === "live" ? "bg-ok/20 text-ok" : "bg-warn/20 text-warn"
                }`}
              >
                {result.mode}
              </span>
            </div>
            <p>{result.answer}</p>
          </div>
        ) : (
          <p className="text-[var(--muted)]">Ask a question to get a copilot briefing.</p>
        )}
      </div>
    </div>
  );
}

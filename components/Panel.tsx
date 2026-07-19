import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  children: ReactNode;
  id?: string;
  headingId?: string;
  actions?: ReactNode;
  live?: boolean;
}

export function Panel({ title, children, id, headingId, actions, live }: PanelProps) {
  const resolvedHeadingId = headingId ?? `${id ?? title.replace(/\s+/g, "-").toLowerCase()}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={resolvedHeadingId}
      className="rounded-lg border bg-[var(--panel)] p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={resolvedHeadingId} className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
          {title}
        </h2>
        {actions}
      </div>
      <div aria-live={live ? "polite" : undefined}>{children}</div>
    </section>
  );
}

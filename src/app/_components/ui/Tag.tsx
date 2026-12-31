import type { ReactNode } from "react";

/** A small gold tag that flags something fresh, such as "New" on an open skill slot. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md border border-lit px-1.5 py-0.5 font-sans text-xs font-bold uppercase tracking-wider text-accent">
      {children}
    </span>
  );
}

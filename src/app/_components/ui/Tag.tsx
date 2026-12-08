import type { ReactNode } from "react";

/** A small accent pill that flags something fresh, such as "New" on an open skill slot. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-accent px-2 py-0.5 text-xs font-bold uppercase tracking-widest text-background">
      {children}
    </span>
  );
}

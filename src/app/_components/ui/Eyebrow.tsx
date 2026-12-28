import type { ReactNode } from "react";
import { cx } from "./cx";

/** The small capitals line above a heading: the game date, or a step in a flow. */
export function Eyebrow({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <p className={cx("text-xs uppercase tracking-widest text-quiet", strong ? "font-semibold" : "font-medium")}>{children}</p>;
}

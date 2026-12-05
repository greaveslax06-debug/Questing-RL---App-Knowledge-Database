import type { ReactNode } from "react";
import { cx } from "./cx";

/** The small capitals line above a heading: the game date, or a step in a flow. */
export function Eyebrow({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <p className={cx("text-xs uppercase tracking-widest opacity-60", strong && "font-semibold")}>{children}</p>;
}

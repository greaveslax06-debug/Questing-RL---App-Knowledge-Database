import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * A page of the black book (R13.1): every screen but the login and the reward screens sits on one.
 * The gold border goes around all of it, so the bottom vines show where a long page ends.
 */
export function Page({ children, className = "gap-6" }: { children: ReactNode; className?: string }) {
  return (
    <main className={cx("relative mx-auto flex w-full max-w-md flex-1 flex-col px-page py-12", className)}>
      <div aria-hidden="true" className="page-border">
        <span className="left-0 top-0 page-corner" />
        <span className="right-0 top-0 rotate-90 page-corner" />
        <span className="bottom-0 right-0 rotate-180 page-corner" />
        <span className="bottom-0 left-0 -rotate-90 page-corner" />
        <span className="top-0.5 page-middle" />
        <span className="bottom-0.5 rotate-180 page-middle" />
      </div>
      {children}
    </main>
  );
}

/** The gold line between two parts of a page. */
export function Divider() {
  return <div aria-hidden="true" className="w-full shrink-0 divider" />;
}

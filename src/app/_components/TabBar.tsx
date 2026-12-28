"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGameState } from "./GameState";
import { HelmetIcon, QuillIcon, ScrollIcon, SettingsIcon, cx } from "./ui";

// The tab bar fixed along the bottom of every signed-in screen (backlog B-047). Log activity
// stands out as a raised medallion. Moments (ui/Moment.tsx) sit above the bar.

const TABS = [
  { href: "/", label: "Character", Icon: HelmetIcon },
  { href: "/quests", label: "Quest log", Icon: ScrollIcon },
  { href: "/log", label: "Log activity", Icon: QuillIcon, prominent: true },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
] as const;

/** Every screen with the bar, and the tab it belongs to. Character creation has none. */
const TAB_OF_SCREEN: Record<string, (typeof TABS)[number]["href"]> = {
  "/": "/",
  "/quests": "/quests",
  "/log": "/log",
  "/settings": "/settings",
  "/end-day": "/",
  "/finish-yesterday": "/",
  "/missed-day": "/",
  "/create-quest": "/",
  "/complete-character": "/",
  "/codex": "/",
};

export function TabBar() {
  const pathname = usePathname();
  const { inGame } = useGameState();
  const current = TAB_OF_SCREEN[pathname];
  // "/" is also the sign-in screen, so it waits to hear which one it is.
  if (!current || (pathname === "/" && !inGame)) return null;

  return (
    <>
      {/* Holds the bar's height at the end of the page, so it never covers content. */}
      <div aria-hidden="true" className="shrink-0 pb-safe">
        <div className="h-tab-bar" />
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-accent/40 bg-surface pb-safe shadow-tab-bar">
        <ul className="mx-auto grid h-tab-bar max-w-md grid-cols-4">
          {TABS.map(({ href, label, Icon, ...tab }) => {
            const selected = href === current;
            const prominent = "prominent" in tab;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={selected ? (href === pathname ? "page" : "true") : undefined}
                  className={cx(
                    "relative flex h-full flex-col items-center justify-end gap-1 pb-2 text-xs",
                    selected || prominent ? "font-bold" : "font-medium",
                    selected ? "text-accent" : !prominent && "opacity-75 hover:opacity-100",
                  )}
                >
                  {selected && <span aria-hidden="true" className="absolute inset-x-4 bottom-0 h-1 rounded-full bg-accent" />}
                  {prominent ? (
                    <span className="flex size-12 items-center justify-center rounded-full bg-accent text-surface shadow-lg ring-4 ring-surface">
                      <Icon className="size-7" />
                    </span>
                  ) : (
                    <Icon className="size-6" />
                  )}
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

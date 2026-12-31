"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGameState } from "./GameState";
import { HelmetIcon, QuillIcon, ScrollIcon, SettingsIcon, cx } from "./ui";

// The tab bar fixed along the bottom of every signed-in screen (backlog B-047). Log stands
// out as a raised medallion, and a ribbon marks the open tab (R13.1). Moments (ui/Moment.tsx) sit above the bar.

const TABS = [
  { href: "/", label: "Character", Icon: HelmetIcon },
  { href: "/quests", label: "Quests", Icon: ScrollIcon },
  { href: "/log", label: "Log", Icon: QuillIcon, prominent: true },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
] as const;

/** Every screen with the bar, and the tab it belongs to. Character creation has none. */
const TAB_OF_SCREEN: Record<string, (typeof TABS)[number]["href"]> = {
  "/": "/",
  "/quests": "/quests",
  "/log": "/log",
  "/settings": "/settings",
  "/end-day": "/",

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
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-frame bg-bar pb-safe">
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
                    "relative flex h-full flex-col items-center justify-end gap-1 pb-3 text-sm",
                    selected ? "font-bold" : "font-medium",
                    selected ? "text-accent" : "text-quiet hover:text-foreground",
                  )}
                >
                  {/* The medallion covers the spot where its ribbon would hang. */}
                  {selected && !prominent && <span aria-hidden="true" className="absolute top-0 ribbon" />}
                  {prominent ? (
                    <span className="flex size-15 items-center justify-center medallion tone-xp">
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

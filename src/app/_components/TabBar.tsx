"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PAGE_TURN, wayTo } from "@/lib/pageTurn";
import { useGameState } from "./GameState";
import { PageTurner } from "./pageTurner";
import { sounds, switches } from "./sounds";
import { HelmetIcon, QuillIcon, ScrollIcon, SettingsIcon, cx } from "./ui";

// The tab bar fixed along the bottom of every signed-in screen (backlog B-047). Log stands
// out as a raised medallion, and a ribbon marks the open tab (R13.1). Moments (ui/Moment.tsx) sit above the bar.
// Going to another tab turns a page (R13.4), in the empty element after the bar.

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
  return <Bar pathname={pathname} current={TABS.findIndex((tab) => tab.href === current)} />;
}

/** False where the player, or their device, doesn't want pages to move. */
const pagesTurn = () => switches.isOn("turn") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `current` is the open tab's place in TABS. */
function Bar({ pathname, current }: { pathname: string; current: number }) {
  const router = useRouter();
  const bar = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const turner = useRef<PageTurner | null>(null);
  /** The tab the turning page goes to. */
  const goingTo = useRef(current);

  useEffect(() => {
    const pages = new PageTurner(room.current!, bar.current!, {
      onStart: () => sounds.playPage(),
      // Not every phone can, and some browsers refuse.
      onLand: () => navigator.vibrate?.(PAGE_TURN.buzz),
    });
    turner.current = pages;
    sounds.preparePage();
    // The phone's back button switches at once, as it always has.
    const back = () => pages.cancel();
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      pages.cancel();
    };
  }, []);

  const open = (to: number) => router.push(TABS[to].href);

  function turnTo(from: number, to: number): boolean {
    const way = wayTo(from, to);
    if (!way || !turner.current || !pagesTurn()) return false;
    goingTo.current = to;
    turner.current.turn({ way, open: () => open(to) });
    return true;
  }

  /** True when a page turns to the tab, now or after the one that's turning. Otherwise the link opens it. */
  function tapped(to: number): boolean {
    if (!turner.current?.turning) return turnTo(current, to);
    const from = goingTo.current;
    turner.current.after(from === to ? null : () => void (turnTo(from, to) || open(to)));
    return true;
  }

  return (
    <>
      {/* Holds the bar's height at the end of the page, so it never covers content. */}
      <div aria-hidden="true" className="shrink-0 pb-safe">
        <div className="h-tab-bar" />
      </div>
      <nav ref={bar} aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-frame bg-bar pb-safe">
        <ul className="mx-auto grid h-tab-bar max-w-md grid-cols-4">
          {TABS.map(({ href, label, Icon, ...tab }, i) => {
            const selected = i === current;
            const prominent = "prominent" in tab;
            return (
              <li key={href}>
                <Link
                  href={href}
                  onNavigate={(e) => {
                    if (tapped(i)) e.preventDefault();
                  }}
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
      <div ref={room} aria-hidden="true" className="hidden turn-room" />
    </>
  );
}

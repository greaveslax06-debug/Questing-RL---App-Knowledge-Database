import Link from "next/link";
import type { CodexEntryView } from "@/lib/types";
import { InlineIcon, buttonClass } from "./ui";

// Loremancer Kren's Codex (docs/LEVEL_UNLOCKS.md, R10.5): short explanations of why the app works
// the way it does. The server sends the open entries. The first one also shows as the Codex opens
// (Moments.tsx).

/** An entry's words and where they come from. */
export function CodexText({ entry }: { entry: CodexEntryView }) {
  return (
    <>
      <blockquote className="text-sm">“{entry.text}”</blockquote>
      <p className="text-xs text-quiet">{entry.source}</p>
    </>
  );
}

/** The way in, on the character sheet. */
export function CodexLink({ entries }: { entries: readonly CodexEntryView[] }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href="/codex" className={buttonClass("secondary", "md")}>
        <InlineIcon name="reading" />
        Kren&apos;s Codex
      </Link>
      <p className="text-sm text-quiet">
        {entries.length === 1 ? "1 entry" : `${entries.length} entries`} on why your quests, streaks and rest work.
      </p>
    </div>
  );
}
